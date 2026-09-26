/**
 * A class string parked in the frontmatter is a stylesheet the markup cannot see at a glance.
 * Put the classes on the element; keep the frontmatter for values that are not style.
 * Props and imports are left alone — those are not hard-coded class lists invented in this file.
 */
import type {Rule} from "eslint";
import {attributeNameOf, isAstroContext} from "#lib/astro.ts";
import type {AstroAttribute, AstroDeclarator, AstroExpression} from "#lib/types/astro.ts";

/**
 * Answers whether an expression mentions one of the hard-coded class bindings.
 * @param {Set<string>} names The frontmatter bindings that hold class strings
 * @param {AstroExpression} expression The expression to walk
 * @returns {boolean} True when a named binding is used
 */
function mentionsClassBinding(names: Set<string>, expression?: AstroExpression): boolean {
	let found = false;

	if (expression && typeof expression === "object") {
		if (expression.type === "Identifier" && typeof expression.name === "string" && names.has(expression.name)) {
			found = true;
		} else {
			const children: unknown[] = [
				expression.object,
				expression.property,
				expression.left,
				expression.right,
				expression.test,
				expression.consequent,
				expression.alternate,
				expression.argument,
				expression.expression,
				expression.callee,
				...(expression.elements ?? []),
				...(expression.arguments ?? []),
				...(expression.expressions ?? []),
				...(expression.properties?.map(function valueOf(property): unknown {
					return property.value;
				}) ?? [])
			];

			found = children.some(function childMentions(child): boolean {
				return child !== null && typeof child === "object" && mentionsClassBinding(names, child as AstroExpression);
			});
		}
	}

	return found;
}

/** Warns when hard-coded class strings live in the frontmatter instead of the markup. */
const rule: Rule.RuleModule = {
	meta: {
		type: "suggestion",
		docs: {description: "Warns when hard-coded class strings sit in Astro frontmatter instead of the markup"},
		messages: {
			frontmatterClass:
				"This class string is hard-coded in the frontmatter. Put it directly on the element (or in class:list) so the markup shows its own styles."
		},
		schema: []
	},

	/**
	 * Collects frontmatter class strings and reports when the markup uses them in class attributes.
	 * @param {Rule.RuleContext} context The rule context eslint hands the rule
	 * @returns {Rule.RuleListener} The visitor eslint runs over the program
	 */
	create: function checkFrontmatterClasses(context: Rule.RuleContext): Rule.RuleListener {
		let visitors: Rule.RuleListener = {};

		if (isAstroContext(context)) {
			const classBindings: Set<string> = new Set();

			visitors = {
				/**
				 * Notes a frontmatter binding whose value is a hard-coded class string.
				 * @param {AstroDeclarator} node The variable declarator
				 */
				VariableDeclarator: function noteBinding(node: unknown): void {
					const declarator = node as AstroDeclarator;
					const id = declarator.id;
					const isLocal = declarator.parent?.kind === "const" || declarator.parent?.kind === "let";

					const init = declarator.init;
					const hardCoded =
						(init?.type === "Literal" && typeof init.value === "string") ||
						(init?.type === "TemplateLiteral" && (init.expressions?.length ?? 0) === 0);

					if (isLocal && id?.type === "Identifier" && typeof id.name === "string" && hardCoded) {
						classBindings.add(id.name);
					}
				},
				/**
				 * Reports when a class attribute uses a frontmatter class string.
				 * @param {AstroAttribute} node The attribute
				 */
				JSXAttribute: function inspectAttribute(node: unknown): void {
					const attribute = node as AstroAttribute;
					const name = attributeNameOf(attribute);
					const expression = attribute.value?.type === "JSXExpressionContainer" ? attribute.value.expression : undefined;

					if ((name === "class" || name === "class:list") && mentionsClassBinding(classBindings, expression)) {
						context.report({node: node as Rule.Node, messageId: "frontmatterClass"});
					}
				}
			};
		}

		return visitors;
	}
};

export default rule;
