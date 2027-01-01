/**
 * A list that never changes is not searched again and again by key.
 * A `Map`, a `Set` or a table that is built once answers at once, and its name says what it is looked up by.
 * Only lists that are sure to stay the same count: imported ones, and constants outside of all functions.
 * A search that runs once while a file loads is left alone, because building a `Map` takes as long as the search.
 * A search for the element itself, as in `levels.find((level) => level === written)`, is left alone, because it has no key.
 * A list that changes is left alone too, because its `Map` would have to be built again after each change.
 */
import type {Rule, Scope} from "eslint";
import type {Node} from "estree";
import {readNode} from "#lib/nodes.ts";
import type {Comparison} from "#lib/types/comparison.ts";

/** The methods that stop at the first match. */
const SEARCHES: Set<string> = new Set(["find", "findIndex", "findLast", "findLastIndex", "some"]);

/** The functions of Svelte whose results change. */
const RUNES: Set<string> = new Set(["$state", "$derived", "$props"]);

/** What a file consists of at the top. Svelte files have scripts instead of a program. */
const TOP_TYPES: Set<string> = new Set(["Program", "SvelteScriptElement"]);

/** The function node types that can run a search more than once. */
const FUNCTION_NODES: Set<string> = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);

/** The nodes that can stand for a key without doing any work of their own. */
const PLAIN_TYPES: Set<string> = new Set(["Identifier", "MemberExpression", "Literal"]);

/**
 * Answers whether a node calls a rune, such as `$derived(...)` or `$derived.by(...)`.
 * @param {Node} node The node to check
 * @returns {boolean} False for every other call
 */
function isRune(node: Node): boolean {
	const callee = node.type === "CallExpression" ? node.callee : node;
	const named = callee.type === "MemberExpression" ? callee.object : callee;

	return node.type === "CallExpression" && named.type === "Identifier" && RUNES.has(named.name);
}

/**
 * Answers whether a definition makes a list that stays the same.
 * A list that starts empty is filled later, so it does not count.
 * @param {Scope.Definition} definition Where the list is declared
 * @returns {boolean} False for state, and for whatever a function makes
 */
function isFixed({type, node, parent: declaration}: Scope.Definition): boolean {
	let fixed = type === "ImportBinding";

	if (type === "Variable" && declaration?.type === "VariableDeclaration" && declaration.kind === "const") {
		const {init: source} = readNode<{init?: Node}>(node);
		const {parent} = readNode<{parent: {type: string; parent: {type: string}}}>(declaration);
		const holder = parent.type === "ExportNamedDeclaration" ? parent.parent : parent;

		if (source) {
			const startsEmpty = source.type === "ArrayExpression" && source.elements.length === 0;

			fixed = TOP_TYPES.has(holder.type) && !startsEmpty && !isRune(source);
		}
	}

	return fixed;
}

/**
 * Finds where the closest variable of a name is declared, from the inside out.
 * @param {Scope.Scope} scope The function or block where the name is used
 * @param {string} name The name as it is written
 * @returns {Scope.Definition[]} The declarations, or an empty list when the file does not declare the name
 */
function findDefinitions(scope: Scope.Scope, name: string): Scope.Definition[] {
	const variable = scope.set.get(name);
	const outer = scope.upper ? findDefinitions(scope.upper, name) : [];

	return variable ? variable.defs : outer;
}

/**
 * Finds the name an expression starts with.
 * @param {Node} node The expression, such as `chip.names`
 * @returns {string} The name, such as "chip", or an empty string when the expression starts with something else
 */
function firstName(node: Node): string {
	let first: Node = node;

	while (first.type === "MemberExpression") {
		first = first.object;
	}

	return first.type === "Identifier" ? first.name : "";
}

/**
 * Draws out the two sides a comparison holds against each other.
 * @param {Comparison} comparison The function handed to the search
 * @returns {Node[]} Both sides of `id === chosenId` or `names.includes(chosenName)`, or an empty list for any other condition
 */
function comparedSides({body}: Comparison): Node[] {
	const [onlyStatement] = body.type === "BlockStatement" ? body.body : [];
	const condition = onlyStatement?.type === "ReturnStatement" ? onlyStatement.argument : body;
	let sides: Node[] = [];

	if (condition?.type === "BinaryExpression" && condition.operator === "===") {
		sides = [condition.left, condition.right];
	} else if (condition?.type === "CallExpression" && condition.callee.type === "MemberExpression") {
		const {object, property} = condition.callee;

		if (property.type === "Identifier" && property.name === "includes") {
			sides = [object, ...condition.arguments];
		}
	}

	return sides;
}

/**
 * Answers whether a comparison only holds a part of the element against a key from outside.
 * @param {Rule.RuleContext} context The rule context
 * @param {Comparison} comparison The function handed to the search
 * @returns {boolean} False when it compares the whole element, two of its parts, or anything that has to be worked out first
 */
function comparesKey(context: Rule.RuleContext, comparison: Comparison): boolean {
	const ownNames = new Set(
		context.sourceCode.getDeclaredVariables(readNode<Rule.Node>(comparison)).map(function toName({name}) {
			return name;
		})
	);
	const sides = comparedSides(comparison);
	const ownSides = sides.filter(function isOwn(side) {
		return ownNames.has(firstName(side));
	});
	const arePlain = sides.every(function isPlain({type}) {
		return PLAIN_TYPES.has(type);
	});
	const [element] = comparison.params;
	const comparesWhole = ownSides.some(function isElement(side) {
		return side.type === "Identifier" && element?.type === "Identifier" && side.name === element.name;
	});

	return ownSides.length === 1 && arePlain && !comparesWhole;
}

/**
 * Answers whether a search runs more than once.
 * @param {Rule.RuleContext} context The rule context
 * @param {Rule.Node} node The search
 * @returns {boolean} True in functions, in derived values and in the markup of a Svelte component
 */
function isRepeated(context: Rule.RuleContext, node: Rule.Node): boolean {
	return context.sourceCode.getAncestors(node).some(function runsAgain(ancestor) {
		const isMarkup = ancestor.type.startsWith("Svelte") && !TOP_TYPES.has(ancestor.type);

		return FUNCTION_NODES.has(ancestor.type) || isMarkup || isRune(ancestor);
	});
}

/** Asks for a lookup in place of a search for a key in a list that never changes. */
const rule: Rule.RuleModule = {
	meta: {
		type: "suggestion",
		docs: {description: "Forbids searching a list that never changes for a key, over and over"},
		messages: {
			repeated: "`{{list}}` never changes, so do not search it each time. Build a `Map`, a `Set` or a table by this key once, and look the key up"
		},
		schema: []
	},

	/**
	 * Watches every call in a file for a search by key.
	 * @param {Rule.RuleContext} context The rule context eslint hands the rule
	 * @returns {Rule.RuleListener} The visitor eslint runs over the program
	 */
	create: function checkSearches(context: Rule.RuleContext): Rule.RuleListener {
		return {
			/**
			 * Reads one call and asks about a search by key.
			 * @param {SimpleCallExpression & Rule.NodeParentExtension} node The call expression
			 */
			CallExpression: function checkCall(node): void {
				const {callee} = node;
				const [comparison] = node.arguments;
				const isInline = comparison?.type === "FunctionExpression" || comparison?.type === "ArrowFunctionExpression";

				if (isInline && callee.type === "MemberExpression" && callee.object.type === "Identifier" && callee.property.type === "Identifier") {
					const {name: list} = callee.object;
					const isSearch = SEARCHES.has(callee.property.name) && comparesKey(context, comparison) && isRepeated(context, node);

					if (isSearch && findDefinitions(context.sourceCode.getScope(node), list).some(isFixed)) {
						context.report({node, messageId: "repeated", data: {list}});
					}
				}
			}
		};
	}
};

export default rule;
