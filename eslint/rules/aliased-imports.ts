/**
 * An import addresses a module by its alias rather than walking the tree to find it.
 * `../lib/` or `../../components/` is a guess at where the reader is sitting today.
 * That breaks when a file is moved and hides what part of the app is being asked for.
 * An alias names the place itself, so the import says which part of the app it wants.
 */
import {dirname, relative, resolve} from "node:path";
import type {Rule} from "eslint";
import {DEFAULT_ALIASES} from "#lib/aliases.ts";
import type {AliasSuggestion, AliasTarget} from "#lib/types/aliases.ts";

/** ESLint loads its own config by a relative path, so that one file's imports stay relative. */
const BOOTSTRAP_CONFIG_PATTERN: RegExp = /(?:^|\/)eslint\.config\.[cm]?[jt]s$/;

/** SvelteKit writes a per-route type declaration next to the route, which has no alias to reach. */
const ROUTE_TYPES_PATTERN: RegExp = /^\.\/\$types(?:\.js)?$/;

/** A backslash, which is how Windows writes the separator between one directory and the next. */
const WINDOWS_SEPARATOR: RegExp = /\\/g;

/** A forward slash or backslash separating directory names. */
const PATH_SEPARATOR: RegExp = /[/\\]/;

/**
 * Finds the alias a relative path should have been written as.
 * @param {string} sourceFile The file making the import
 * @param {string} importPath The import string
 * @param {AliasTarget[]} aliases The aliases this project declares
 * @returns {{suggestion?: AliasSuggestion}} The alias and the import to write instead, when the path reaches one
 */
function findAliasReplacement(sourceFile: string, importPath: string, aliases: AliasTarget[]): {suggestion?: AliasSuggestion} {
	const normalizedSource = sourceFile.replace(WINDOWS_SEPARATOR, "/");
	const isReachable = importPath.startsWith(".") && !ROUTE_TYPES_PATTERN.test(importPath) && !BOOTSTRAP_CONFIG_PATTERN.test(normalizedSource);
	const found: {suggestion?: AliasSuggestion} = {};

	if (isReachable) {
		const resolved = resolve(dirname(sourceFile), importPath);
		const relativeToRoot = relative(process.cwd(), resolved).replace(WINDOWS_SEPARATOR, "/");
		const matching = aliases.find(function reaches(target: AliasTarget): boolean {
			return relativeToRoot === target.prefix || relativeToRoot.startsWith(`${target.prefix}/`);
		});

		if (matching) {
			found.suggestion = {alias: matching.alias, suggested: `${matching.alias}${relativeToRoot.slice(matching.prefix.length)}`};
		}
	}

	return found;
}

/**
 * Asks about one import path, and offers the alias that reaches the same module.
 * @param {Rule.RuleContext} context The rule context
 * @param {AliasTarget[]} aliases The configured aliases
 * @param {Rule.Node} sourceNode The string the import names its module with
 * @param {string} importPath What that string says
 */
function inspectImportSource(context: Rule.RuleContext, aliases: AliasTarget[], sourceNode: Rule.Node, importPath: string): void {
	const normalizedSource = context.filename.replace(WINDOWS_SEPARATOR, "/");
	const isExempt = ROUTE_TYPES_PATTERN.test(importPath) || BOOTSTRAP_CONFIG_PATTERN.test(normalizedSource);

	if (!isExempt) {
		const found = findAliasReplacement(context.filename, importPath, aliases);
		const replacement = found.suggestion;

		if (replacement) {
			context.report({
				node: sourceNode,
				messageId: "useAlias",
				data: {alias: replacement.alias, suggested: replacement.suggested},
				fix: function applyAliasFix(fixer): Rule.Fix {
					return fixer.replaceText(sourceNode, `"${replacement.suggested}"`);
				}
			});
		} else if (importPath.split(PATH_SEPARATOR).includes("..")) {
			context.report({
				node: sourceNode,
				messageId: "noRelative"
			});
		}
	}
}

/**
 * Reads whatever module string a declaration carries, when it carries one.
 * @param {Rule.RuleContext} context The rule context
 * @param {AliasTarget[]} aliases The configured aliases
 * @param {{source?: {type?: string; value?: string}}} node The import or export declaration
 */
function inspectDeclaration(context: Rule.RuleContext, aliases: AliasTarget[], node: unknown): void {
	const source = (node as {source?: {value?: unknown; type?: string}}).source;

	if (source && typeof source.value === "string") {
		inspectImportSource(context, aliases, source as Rule.Node, source.value);
	}
}

/** Addresses a module by the name of the place it lives, rather than by the way there from here. */
const rule: Rule.RuleModule = {
	meta: {
		type: "suggestion",
		docs: {description: "Enforces path aliases rather than relative paths that walk the tree"},
		messages: {
			useAlias: "Use {{alias}} rather than a relative path to reach {{suggested}}",
			noRelative: "Use an import alias rather than a relative path that walks up the tree"
		},
		fixable: "code",
		schema: [
			{
				type: "array",
				items: {
					type: "object",
					properties: {prefix: {type: "string"}, alias: {type: "string"}},
					required: ["prefix", "alias"],
					additionalProperties: false
				}
			}
		]
	},

	/**
	 * Watches every import in a file for a path that walks the tree to somewhere with a name.
	 * @param {Rule.RuleContext} context The rule context eslint hands the rule
	 * @returns {Rule.RuleListener} The visitor eslint runs over the program
	 */
	create: function checkImports(context: Rule.RuleContext): Rule.RuleListener {
		const [configured] = context.options as [AliasTarget[]?];
		const aliases = configured ?? DEFAULT_ALIASES;

		return {
			ImportDeclaration: function checkImportDeclaration(node: unknown): void {
				inspectDeclaration(context, aliases, node);
			},
			ExportNamedDeclaration: function checkExportNamedDeclaration(node: unknown): void {
				inspectDeclaration(context, aliases, node);
			},
			ExportAllDeclaration: function checkExportAllDeclaration(node: unknown): void {
				inspectDeclaration(context, aliases, node);
			},
			/**
			 * Reads the module string a dynamic import names, when it names one at all.
			 * @param {ImportExpression & Rule.NodeParentExtension} node The import expression
			 */
			ImportExpression: function checkImportExpression(node): void {
				const source = node.source as {type?: string; value?: unknown};

				if (source.type === "Literal" && typeof source.value === "string") {
					inspectImportSource(context, aliases, source as Rule.Node, source.value);
				}
			}
		};
	}
};

export default rule;
