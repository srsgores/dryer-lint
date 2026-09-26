/**
 * A component that swallows extra props leaves the caller nowhere to put class names, ids and data attributes.
 * Rest them as `attributes` or `rest`, and spread that same name onto an element so they reach the markup.
 * Pages under `pages/` are routes, not components, and are left alone.
 */
import type {Rule} from "eslint";
import {ASTRO_PAGE, isAstroContext, WINDOWS_SEPARATOR} from "#lib/astro.ts";
import type {AstroNamedArgument} from "#lib/types/astro.ts";

/** The rest names this house accepts for leftover props. */
const REST_NAMES: Set<string> = new Set(["attributes", "rest"]);

/** Requires Astro components to rest leftover props and spread them onto an element. */
const rule: Rule.RuleModule = {
	meta: {
		type: "problem",
		docs: {description: "Requires Astro components to rest and spread leftover props as attributes or rest"},
		messages: {
			missingSpread:
				"This component never rests leftover props as `...attributes` or `...rest` and spreads that same name onto an element. Callers have nowhere to put class names and other attributes."
		},
		schema: []
	},

	/**
	 * Watches rest bindings and spreads in an Astro component, and asks that one accepted name do both jobs.
	 * @param {Rule.RuleContext} context The rule context eslint hands the rule
	 * @returns {Rule.RuleListener} The visitor eslint runs over the program
	 */
	create: function checkSpreadAttributes(context: Rule.RuleContext): Rule.RuleListener {
		let visitors: Rule.RuleListener = {};

		if (isAstroContext(context) && !ASTRO_PAGE.test(context.filename.replace(WINDOWS_SEPARATOR, "/"))) {
			const rested: Set<string> = new Set();
			const spread: Set<string> = new Set();

			visitors = {
				/**
				 * Notes a rest binding named `attributes` or `rest`.
				 * @param {AstroNamedArgument} node The rest element
				 */
				RestElement: function noteRest(node: unknown): void {
					const argument = (node as AstroNamedArgument).argument;
					const name = argument?.type === "Identifier" && typeof argument.name === "string" ? argument.name : "";

					if (REST_NAMES.has(name)) {
						rested.add(name);
					}
				},
				/**
				 * Notes a spread of a bare identifier.
				 * @param {AstroNamedArgument} node The spread attribute
				 */
				JSXSpreadAttribute: function noteSpread(node: unknown): void {
					const argument = (node as AstroNamedArgument).argument;
					const name = argument?.type === "Identifier" && typeof argument.name === "string" ? argument.name : "";

					if (REST_NAMES.has(name)) {
						spread.add(name);
					}
				},
				/**
				 * Reports when no accepted name was both rested and spread.
				 * @param {AST.Program | (AST.Program & { parent: null; })} node The program
				 */
				"Program:exit": function reportMissing(node): void {
					const matched = [...rested].some(function wasSpread(name: string): boolean {
						return spread.has(name);
					});

					if (!matched) {
						context.report({node, messageId: "missingSpread"});
					}
				}
			};
		}

		return visitors;
	}
};

export default rule;
