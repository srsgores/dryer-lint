/**
 * A union with `null` or `undefined` has not decided what it holds.
 * The value has a shape, or the parameter is optional. A second type for "maybe missing" is the author guessing.
 */
import type {Rule} from "eslint";
import type {Comment} from "estree";
import {readNode} from "#lib/nodes.ts";

/** The asterisk a block comment's lines are drawn with, which is not part of what was said. */
const DRAWN_MARGIN: RegExp = /^\s*\*?/;

/** A `@param` or `@returns` tag, and whatever was written after the tag name. */
const TAG_OPEN: RegExp = /^@(param|returns|return)\b\s*(.*)$/;

/** `null` or `undefined` joined to another type, in either order. */
const NULLISH_UNION: RegExp = /(?:\||&)\s*(?:null|undefined)\b|\b(?:null|undefined)\s*(?:\||&)/;

/**
 * Reads the `{type}` a tag opens with, when one was written.
 * @param {string} text What follows the tag name
 * @returns {string} The type, or an empty string when the tag has none
 */
function typeOf(text: string): string {
	const body = text.trimStart();
	let type = "";

	if (body.startsWith("{")) {
		let depth = 0;
		let taken = "";
		let open = true;

		for (const char of body) {
			if (open) {
				taken += char;

				if (char === "{") {
					depth += 1;
				} else if (char === "}") {
					depth -= 1;
				}

				if (depth === 0) {
					open = false;
				}
			}
		}

		if (!open) {
			type = taken.slice(1, -1).trim();
		}
	}

	return type;
}

/**
 * Names `null` or `undefined` when a union type includes one of them.
 * @param {Rule.Node} node The union type
 * @returns {string} The hole, or an empty string when the union names only real types
 */
function holeOf(node: Rule.Node): string {
	const union = readNode<{types?: Array<{type?: string}>}>(node);
	let hole = "";

	for (const part of union.types ?? []) {
		if (hole === "" && part.type === "TSNullKeyword") {
			hole = "null";
		} else if (hole === "" && part.type === "TSUndefinedKeyword") {
			hole = "undefined";
		}
	}

	return hole;
}

/**
 * Asks about a `@param` or `@returns` whose type is a union with `null` or `undefined`.
 * @param {Rule.RuleContext} context The rule context
 * @param {Comment} comment The block comment
 */
function inspectComment(context: Rule.RuleContext, comment: Comment): void {
	if (comment.type === "Block") {
		const loc = comment.loc;
		const start = loc ? loc.start.line : 1;

		for (const [offset, line] of comment.value.split("\n").entries()) {
			const said = line.replace(DRAWN_MARGIN, "").trim();
			const opened = TAG_OPEN.exec(said);

			if (opened) {
				const [, , rest = ""] = opened;
				const type = typeOf(rest);
				const at = {line: start + offset, column: 0};

				if (NULLISH_UNION.test(type)) {
					const hole = type.includes("null") ? "null" : "undefined";

					context.report({loc: {start: at, end: at}, messageId: "nullishUnion", data: {hole}});
				}
			}
		}
	}
}

/** Asks a union to name one shape, not a shape plus `null` or `undefined`. */
const rule: Rule.RuleModule = {
	meta: {
		type: "suggestion",
		docs: {description: "Disallows unions with null or undefined"},
		messages: {
			nullishUnion: "Do not union with {{hole}}. Name the shape, or make the parameter optional."
		},
		schema: []
	},

	/**
	 * Reads union types and JSDoc tags and asks about the ones that add `null` or `undefined`.
	 * @param {Rule.RuleContext} context The rule context eslint hands the rule
	 * @returns {Rule.RuleListener} The visitor eslint runs over the program
	 */
	create: function checkNullishUnions(context: Rule.RuleContext): Rule.RuleListener {
		return {
			/**
			 * Asks about one union type.
			 * @param {Rule.Node} node The union type
			 */
			TSUnionType: function checkUnion(node: Rule.Node): void {
				const hole = holeOf(node);

				if (hole !== "") {
					context.report({node, messageId: "nullishUnion", data: {hole}});
				}
			},
			/**
			 * Reads every block comment in the file.
			 */
			Program: function inspectProgramComments(): void {
				for (const comment of context.sourceCode.getAllComments()) {
					inspectComment(context, readNode<Comment>(comment));
				}
			}
		};
	}
};

export default rule;
