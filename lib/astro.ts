/** Shared checks and JSX reads for Astro-only rules. */
import type {Rule} from "eslint";
import type {AstroAttribute, AstroElement} from "#lib/types/astro.ts";

/** A backslash, which is how Windows writes the separator between one directory and the next. */
export const WINDOWS_SEPARATOR: RegExp = /\\/g;

/** An Astro file, by its extension. */
const ASTRO_FILE: RegExp = /\.astro$/;

/** An Astro page route, which is not a component and does not take a slot or rest spread. */
export const ASTRO_PAGE: RegExp = /(?:^|\/)pages\//;

/**
 * Answers whether the rule should run: an Astro file, and when the parser says so, one it actually parsed as Astro.
 * @param {Rule.RuleContext} context The rule context eslint hands the rule
 * @returns {boolean} True when the house Astro rules apply
 */
export function isAstroContext(context: Rule.RuleContext): boolean {
	const fromParser = (context.sourceCode.parserServices as {isAstro?: boolean})?.isAstro;
	const filename = context.filename.replace(WINDOWS_SEPARATOR, "/");

	return ASTRO_FILE.test(filename) && fromParser !== false;
}

/**
 * Reads the attribute name, including a `class:list` namespace.
 * @param {AstroAttribute} attribute The attribute
 * @returns {string} The name as written, or an empty string
 */
export function attributeNameOf(attribute: AstroAttribute): string {
	const written = attribute.name;
	let name = "";

	if (written?.type === "JSXIdentifier" && typeof written.name === "string") {
		name = written.name;
	} else if (written?.type === "JSXNamespacedName") {
		const space = written.namespace?.name;
		const local = typeof written.name === "object" ? written.name?.name : written.name;

		if (typeof space === "string" && typeof local === "string") {
			name = `${space}:${local}`;
		}
	}

	return name;
}

/**
 * Finds an attribute by name on an opening tag.
 * @param {AstroElement} node The element
 * @param {string} wanted The name to find
 * @returns {{attribute?: AstroAttribute}} The attribute, when the tag wrote one by that name
 */
export function findAttribute(node: unknown, wanted: string): {attribute?: AstroAttribute} {
	const match = ((node as AstroElement).openingElement?.attributes ?? []).find(function matches(attribute: AstroAttribute): boolean {
		return attributeNameOf(attribute) === wanted;
	});
	const located: {attribute?: AstroAttribute} = {};

	if (match) {
		located.attribute = match;
	}

	return located;
}
