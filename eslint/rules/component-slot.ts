/**
 * A component that cannot take children is a page written in the wrong place.
 * The default `<slot />` is how a caller fills the component; a named slot alone does not answer that.
 * Pages under `pages/` are routes, not components, and are left alone.
 */
import type {Rule} from "eslint";
import {ASTRO_PAGE, findAttribute, isAstroContext, WINDOWS_SEPARATOR} from "#lib/astro.ts";
import type {AstroElement} from "#lib/types/astro.ts";

/** Requires every Astro component to render a default `<slot />`. */
const rule: Rule.RuleModule = {
	meta: {
		type: "problem",
		docs: {description: "Requires Astro components to render a default <slot />"},
		messages: {
			missingSlot:
				"This component never renders a default <slot />. Add one so callers can pass children, or move the file under pages/ if it is a route."
		},
		schema: []
	},

	/**
	 * Watches every slot in an Astro component and asks for a default one by the end of the file.
	 * @param {Rule.RuleContext} context The rule context eslint hands the rule
	 * @returns {Rule.RuleListener} The visitor eslint runs over the program
	 */
	create: function checkDefaultSlot(context: Rule.RuleContext): Rule.RuleListener {
		let visitors: Rule.RuleListener = {};

		if (isAstroContext(context) && !ASTRO_PAGE.test(context.filename.replace(WINDOWS_SEPARATOR, "/"))) {
			let hasDefaultSlot = false;

			visitors = {
				/**
				 * Notes a default slot when one appears.
				 * @param {AstroElement} node The element
				 */
				JSXElement: function noteSlot(node: unknown): void {
					const name = (node as AstroElement).openingElement?.name;
					const tag = name?.type === "JSXIdentifier" && typeof name.name === "string" ? name.name : "";

					if (tag === "slot" && !findAttribute(node, "name").attribute) {
						hasDefaultSlot = true;
					}
				},
				/**
				 * Reports when the file never rendered a default slot.
				 * @param {AST.Program | (AST.Program & { parent: null; })} node The program
				 */
				"Program:exit": function reportMissing(node): void {
					if (!hasDefaultSlot) {
						context.report({node, messageId: "missingSlot"});
					}
				}
			};
		}

		return visitors;
	}
};

export default rule;
