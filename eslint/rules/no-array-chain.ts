/**
 * One walk through a list is enough.
 * Chaining `map`, `filter`, `flatMap`, `reduce` or `forEach` walks the same elements again for a second job.
 * Fold the steps into one `flatMap` or `reduce` so the list is read once and the result is built in place.
 * Chaining `map` or `filter` into a search such as `find` or `some` walks the whole list before the search may stop.
 * Test the condition inside the search, so that it ends at the first match.
 * Where the search needs what `map` makes, `list.values().map(...).find(...)` makes one element at a time and stops too.
 */
import type {Rule} from "eslint";
import {readNode} from "#lib/nodes.ts";

/** Array methods that walk every element, so chaining two of them is two passes. */
const WALKING_METHODS: Set<string> = new Set(["map", "filter", "flatMap", "reduce", "reduceRight", "forEach"]);

/** The methods that hand out one element at a time, so a `map` behind them stops with the search. */
const LAZY_METHODS: Set<string> = new Set(["values", "keys", "entries"]);

/**
 * The searches that can take in the walk before them, by the name of that walk.
 * An index counts in the list it searches, and a `find` after `flatMap` hands out an element that the first list does not hold.
 * Neither can move into the search, so those chains are left alone.
 */
const SEARCHES_AFTER_WALK: Map<string, Set<string>> = new Map([
	["map", new Set(["find", "findLast", "findIndex", "findLastIndex", "some", "every"])],
	["filter", new Set(["find", "findLast", "some", "every"])],
	["flatMap", new Set(["some", "every"])]
]);

/**
 * Names the array method called on a value, when the call is written as `value.method(...)`.
 * @param {Set<string>} methods The names to look for
 * @param {Rule.Node} node The call, or whatever sits where a call was expected
 * @returns {string} The method name, or an empty string when it is not that shape or not one of the names
 */
function arrayMethodName(methods: Set<string>, node?: Rule.Node): string {
	let name = "";

	if (node?.type === "CallExpression") {
		const callee = readNode<{callee?: Rule.Node}>(node).callee;

		if (callee?.type === "MemberExpression" && !readNode<{computed?: boolean}>(callee).computed) {
			const property = readNode<{property?: Rule.Node}>(callee).property;

			const written = (property as {name?: string}).name ?? "";

			if (property?.type === "Identifier" && methods.has(written)) {
				name = written;
			}
		}
	}

	return name;
}

/** Folds two walks through a list into the one walk that was needed, and a walk before a search into the search. */
const rule: Rule.RuleModule = {
	meta: {
		type: "suggestion",
		docs: {description: "Forbids chaining array walks, and walks before a search; fold them into one"},
		messages: {
			chained: "Chaining `.{{inner}}()` into `.{{outer}}()` walks the list twice. Fold both steps into one `flatMap` or `reduce`",
			searched:
				"`.{{inner}}()` walks the whole list before `.{{outer}}()` can stop at a match. Test the condition inside `.{{outer}}()`, or begin with `.values()`"
		},
		schema: []
	},

	/**
	 * Watches every call in a file for a walk fed straight into another walk or into a search.
	 * @param {Rule.RuleContext} context The rule context eslint hands the rule
	 * @returns {Rule.RuleListener} The visitor eslint runs over the program
	 */
	create: function checkArrayChains(context: Rule.RuleContext): Rule.RuleListener {
		return {
			/**
			 * Reads one call and asks about a walk fed straight into it.
			 * @param {SimpleCallExpression & Rule.NodeParentExtension} node The call expression
			 */
			CallExpression: function checkCall(node): void {
				const callee = (node as {callee?: {object?: Rule.Node}}).callee;
				const inner = arrayMethodName(WALKING_METHODS, callee?.object);

				if (inner !== "") {
					const outer = arrayMethodName(WALKING_METHODS, node as Rule.Node);
					const source = readNode<{callee: {object?: Rule.Node}}>(callee?.object as Rule.Node).callee.object;
					/* `Object.values(table)` makes a whole list, and only `list.values()` without arguments hands out one element at a time. */
					const isLazy =
						arrayMethodName(LAZY_METHODS, source) !== "" && readNode<{arguments: Rule.Node[]}>(source as Rule.Node).arguments.length === 0;
					const search = arrayMethodName(SEARCHES_AFTER_WALK.get(inner) ?? new Set(), node as Rule.Node);

					if (outer !== "") {
						context.report({node: node as Rule.Node, messageId: "chained", data: {inner, outer}});
					} else if (search !== "" && !isLazy) {
						context.report({node: node as Rule.Node, messageId: "searched", data: {inner, outer: search}});
					}
				}
			}
		};
	}
};

export default rule;
