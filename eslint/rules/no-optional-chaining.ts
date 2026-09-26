/**
 * Optional chaining is what you write when you have not decided whether the value is there.
 * A parameter and the data it carries should have one shape, so the read is `node.name` and not `node?.name`.
 */
import type {Rule} from "eslint";
import {readNode} from "#lib/nodes.ts";

/** Warns when a read uses `?.` instead of a shape that is known to be there. */
const rule: Rule.RuleModule = {
	meta: {
		type: "suggestion",
		docs: {description: "Warns against optional chaining. Shape the input so the value is there"},
		messages: {
			optionalChain: "Optional chaining means this value might be missing. Shape the input so it is there."
		},
		schema: []
	},

	/**
	 * Reads every member and call and asks about the ones reached through `?.`.
	 * @param {Rule.RuleContext} context The rule context eslint hands the rule
	 * @returns {Rule.RuleListener} The visitor eslint runs over the program
	 */
	create: function checkOptionalChaining(context: Rule.RuleContext): Rule.RuleListener {
		return {
			/**
			 * Asks about a member read through `?.`.
			 * @param {Rule.Node} node The member expression
			 */
			MemberExpression: function checkMember(node: Rule.Node): void {
				const link = readNode<{optional?: boolean}>(node);

				if (link.optional === true) {
					context.report({node, messageId: "optionalChain"});
				}
			},
			/**
			 * Asks about a call through `?.`.
			 * @param {Rule.Node} node The call expression
			 */
			CallExpression: function checkCall(node: Rule.Node): void {
				const link = readNode<{optional?: boolean}>(node);

				if (link.optional === true) {
					context.report({node, messageId: "optionalChain"});
				}
			}
		};
	}
};

export default rule;
