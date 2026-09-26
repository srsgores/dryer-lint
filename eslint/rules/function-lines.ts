/**
 * A function declared on its own has to be worth the trip.
 * Under three lines, the name costs more than the logic it holds.
 * Put that logic in the caller, or write it inline where it is used.
 * A callback or a method is already at that place, and is left alone.
 */
import type {Rule} from "eslint";
import {readNode} from "#lib/nodes.ts";

/** How many lines of body a function declared apart from its use has to occupy. */
const MINIMUM_BODY_LINES = 3;

/** Parents that store a function apart from the call that uses it. */
const STORED_FUNCTION: Set<string> = new Set(["VariableDeclarator", "AssignmentExpression", "ExportDefaultDeclaration"]);

/**
 * Answers whether a function is declared apart from the place it is used.
 * A callback or a method is already written inline, which is where a short function is told to go.
 * @param {Rule.Node} node The function
 * @returns {boolean} True when the function stands on its own
 */
function standsApart(node: Rule.Node): boolean {
	const parent = node.parent;
	let apart = node.type === "FunctionDeclaration";

	if (!apart && parent) {
		apart = STORED_FUNCTION.has(parent.type);
	}

	return apart;
}

/**
 * Counts the lines the body occupies, ignoring the signature, the braces and any blank line between statements.
 * @param {Rule.Node} node The function
 * @returns {number} How many lines the statements cover, or the expression body when there is no block
 */
function linesOccupied(node: Rule.Node): number {
	const body = (node as {body?: Rule.Node}).body;
	const occupied: Set<number> = new Set();
	let count = 0;

	if (body?.type === "BlockStatement") {
		const statements = readNode<{body?: Rule.Node[]}>(body).body ?? [];

		for (const statement of statements) {
			const start = statement.loc?.start.line ?? 0;
			const end = statement.loc?.end.line ?? start;

			for (let line = start; line <= end; line += 1) {
				occupied.add(line);
			}
		}

		count = occupied.size;
	} else if (body?.loc) {
		count = body.loc.end.line - body.loc.start.line + 1;
	}

	return count;
}

/**
 * Reads the name a function was given, including one stored in a variable.
 * @param {Rule.Node} node The function
 * @returns {string} The name, or an empty string when it has none
 */
function functionName(node: Rule.Node): string {
	const named = node as {id?: {name?: string}};
	const parent = node.parent as {type?: string; id?: {name?: string}};
	let name = named.id?.name ?? "";

	if (name === "" && parent?.type === "VariableDeclarator") {
		name = parent.id?.name ?? "";
	}

	return name;
}

/**
 * Reports a function declared apart from its use when the body covers fewer than three lines.
 * @param {Rule.RuleContext} context The rule context
 * @param {Rule.Node} node The function
 */
function reportShort(context: Rule.RuleContext, node: Rule.Node): void {
	const body = (node as {body?: Rule.Node}).body;
	const name = functionName(node);
	const lines = linesOccupied(node);

	if (body && standsApart(node) && lines < MINIMUM_BODY_LINES) {
		context.report({node, messageId: name === "" ? "shortUnnamed" : "short", data: {name}});
	}
}

/** Asks a function declared on its own to occupy at least three lines, and leaves a callback or a method alone. */
const rule: Rule.RuleModule = {
	meta: {
		type: "suggestion",
		docs: {description: "A function declared on its own occupies at least three lines; otherwise the logic is inlined"},
		schema: [],
		messages: {
			short: "{{name}} is shorter than three lines. Put the logic in the caller, or write it inline where it is used.",
			shortUnnamed: "This function is shorter than three lines. Put the logic in the caller, or write it inline where it is used."
		}
	},

	/**
	 * Watches every function declared apart from its use.
	 * @param {Rule.RuleContext} context The rule context eslint hands the rule
	 * @returns {Rule.RuleListener} The visitor eslint runs over the program
	 */
	create: function checkFunctionLines(context: Rule.RuleContext): Rule.RuleListener {
		return {
			/**
			 * Weighs a function declaration.
			 * @param {Rule.Node} node The function declaration
			 */
			FunctionDeclaration: function weighDeclaration(node): void {
				reportShort(context, node as Rule.Node);
			},
			/**
			 * Weighs a function expression stored apart from its call.
			 * @param {Rule.Node} node The function expression
			 */
			FunctionExpression: function weighExpression(node): void {
				reportShort(context, node as Rule.Node);
			},
			/**
			 * Weighs an arrow stored apart from its call.
			 * @param {Rule.Node} node The arrow function
			 */
			ArrowFunctionExpression: function weighArrow(node): void {
				reportShort(context, node as Rule.Node);
			}
		};
	}
};

export default rule;
