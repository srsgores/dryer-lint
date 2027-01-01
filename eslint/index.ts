/**
 * The house rules, gathered so a project asks for them in one line.
 * A name is the cheapest documentation there is, so `outcome` or `data` is a lint error rather than a review note.
 * A function answers in one place, a comment says its piece on one line, and a box takes the size its content asks for.
 * Everything else about style is prettier's.
 */
import js from "@eslint/js";
import type {ESLint, Linter} from "eslint";
import {defineConfig, globalIgnores} from "eslint/config";
import prettier from "eslint-config-prettier";
import jsdoc from "eslint-plugin-jsdoc";
import globals from "globals";
import tseslint from "typescript-eslint";
import {DEFAULT_ALIASES} from "#lib/aliases.ts";
import {loadOptional} from "#lib/optional.ts";
import type {DryerLintOptions} from "#lib/types/options.ts";
import type {AstroPlugin, SveltePlugin} from "#lib/types/optional-peers.ts";
import aliasedImports from "#eslint/rules/aliased-imports.ts";
import arrayDestructuring from "#eslint/rules/array-destructuring.ts";
import classList from "#eslint/rules/class-list.ts";
import componentSlot from "#eslint/rules/component-slot.ts";
import documentedTypes from "#eslint/rules/documented-types.ts";
import explicitFragment from "#eslint/rules/explicit-fragment.ts";
import functionLines from "#eslint/rules/function-lines.ts";
import headingGroup from "#eslint/rules/heading-group.ts";
import hiddenAttribute from "#eslint/rules/hidden-attribute.ts";
import imageLayout from "#eslint/rules/image-layout.ts";
import logicalClasses from "#eslint/rules/logical-classes.ts";
import namedFunctions from "#eslint/rules/named-functions.ts";
import namedPatterns from "#eslint/rules/named-patterns.ts";
import naturalSize from "#eslint/rules/natural-size.ts";
import noArrayChain from "#eslint/rules/no-array-chain.ts";
import noBareDivs from "#eslint/rules/no-bare-divs.ts";
import noFrontmatterClasses from "#eslint/rules/no-frontmatter-classes.ts";
import noHiddenClasses from "#eslint/rules/no-hidden-classes.ts";
import noInlineSql from "#eslint/rules/no-inline-sql.ts";
import noNullishUnion from "#eslint/rules/no-nullish-union.ts";
import noOptionalChaining from "#eslint/rules/no-optional-chaining.ts";
import noProseLineComments from "#eslint/rules/no-prose-line-comments.ts";
import noRepeatedSearch from "#eslint/rules/no-repeated-search.ts";
import notesAreAsides from "#eslint/rules/notes-are-asides.ts";
import oneReturn from "#eslint/rules/one-return.ts";
import spreadAttributes from "#eslint/rules/spread-attributes.ts";
import starwindComponents, {fieldRule as starwindField} from "#eslint/rules/starwind-components.ts";
import switchBreak from "#eslint/rules/switch-break.ts";
import themeColours from "#eslint/rules/theme-colours.ts";
import topLevelFunctions from "#eslint/rules/top-level-functions.ts";
import typesDirectory from "#eslint/rules/types-directory.ts";
import unbrokenSentences from "#eslint/rules/unbroken-sentences.ts";
import unwrappedComments from "#eslint/rules/unwrapped-comments.ts";
import verbFirstDescriptions from "#eslint/rules/verb-first-descriptions.ts";

/** The rules this house writes itself, since neither eslint nor its plugins ship them. */
export const plugin = {
	meta: {name: "dryer-lint"},
	rules: {
		"aliased-imports": aliasedImports,
		"array-destructuring": arrayDestructuring,
		"class-list": classList,
		"component-slot": componentSlot,
		"documented-types": documentedTypes,
		"explicit-fragment": explicitFragment,
		"function-lines": functionLines,
		"heading-group": headingGroup,
		"hidden-attribute": hiddenAttribute,
		"image-layout": imageLayout,
		"logical-classes": logicalClasses,
		"named-functions": namedFunctions,
		"named-patterns": namedPatterns,
		"natural-size": naturalSize,
		"no-array-chain": noArrayChain,
		"no-bare-div": noBareDivs,
		"no-bare-divs": noBareDivs,
		"no-frontmatter-classes": noFrontmatterClasses,
		"no-hidden-attribute": hiddenAttribute,
		"no-hidden-class": noHiddenClasses,
		"no-hidden-classes": noHiddenClasses,
		"no-inline-sql": noInlineSql,
		"no-nested-functions": topLevelFunctions,
		"no-nullish-union": noNullishUnion,
		"no-optional-chaining": noOptionalChaining,
		"no-prose-line-comments": noProseLineComments,
		"no-repeated-search": noRepeatedSearch,
		"notes-are-asides": notesAreAsides,
		"one-return": oneReturn,
		"prefer-hgroup": headingGroup,
		"spread-attributes": spreadAttributes,
		"starwind-components": starwindComponents,
		"starwind-field": starwindField,
		"switch-break": switchBreak,
		"theme-colours": themeColours,
		"top-level-functions": topLevelFunctions,
		"types-directory": typesDirectory,
		"unbroken-sentences": unbrokenSentences,
		"unwrapped-comments": unwrappedComments,
		"verb-first-descriptions": verbFirstDescriptions
	}
};

/**
 * Names that say what something is made of rather than what it is, or nothing at all.
 * The list is the two projects' own lists put together, so a name barred in one is barred in the other.
 */
export const VAGUE_NAMES: string[] = [
	"outcome",
	"outcomes",
	"item",
	"items",
	"entry",
	"entries",
	"thing",
	"things",
	"stuff",
	"info",
	"obj",
	"temp",
	"tmp",
	"val",
	"vals",
	"arr",
	"res",
	"req",
	"foo",
	"bar",
	"baz",
	"cb",
	"fn",
	"elem",
	"ret",
	"num",
	"str",
	"payload",
	"value",
	"values",
	"data",
	"result",
	"results",
	"response",
	"resp",
	"contents",
	"content",
	"handler",
	"callback",
	"el",
	"evt",
	"args",
	"params",
	"opts",
	"cfg",
	"ctx",
	"msg",
	"idx"
];

/** What is not ours to name: build output, dependencies, generated catalogues, test artefacts and vendored parts. */
export const DEFAULT_IGNORES: string[] = [
	"dist/**",
	"build/**",
	".svelte-kit/**",
	".astro/**",
	".netlify/**",
	".wrangler/**",
	"node_modules/**",
	"playwright-report/**",
	"test-results/**",
	"src/locales/**",
	"**/components/ui/**"
];

/** The files the house rules are written for, before a project says otherwise. */
export const DEFAULT_FILES: string[] = ["**/*.{js,mjs,cjs,ts,mts}"];

/** The files that are tests, which are held to the same style but not to the same names. */
export const DEFAULT_TEST_FILES: string[] = ["**/*.test.ts", "**/tests/**", "acceptance/**"];

/** Svelte writes components and the modules that share their runes in three extensions. */
const SVELTE_FILES: string[] = ["**/*.svelte", "**/*.svelte.ts", "**/*.svelte.js"];

/** Astro writes pages, layouts and components in one. */
const ASTRO_FILES: string[] = ["**/*.astro"];

/** HTML writes standalone markup pages. */
const HTML_FILES: string[] = ["**/*.html"];

/** Virtual script blocks preprocessors extract from markup, which typescript's project service does not know. */
const FRAMEWORK_VIRTUAL_FILES: string[] = ["**/*.astro/*", "**/*.svelte/*"];

/**
 * The packages a project installs only when it writes in the framework they serve.
 * Each is a value rather than something written inline, so nothing resolves it until a project turns that option on.
 */
const SVELTE_PLUGIN = "eslint-plugin-svelte";

/** The astro plugin, which brings the rules an astro page answers to. */
const ASTRO_PLUGIN = "eslint-plugin-astro";

/** The astro parser, which is what reads a page's frontmatter and its markup as one file. */
const ASTRO_PARSER = "astro-eslint-parser";

/** The HTML parser, which reads tags and attributes in .html files. */
const HTML_PARSER = "@html-eslint/parser";

/** Canonical Tailwind class names, which the house asks for so `eslint --fix` can rewrite them. */
const CANONICAL_PLUGIN = "eslint-plugin-tailwind-canonical-classes";

/** A function longer than a glance is documented; shorter ones read as prose. */
const GLANCEABLE_LINES = 4;

/** What a value is must be known, not guessed at from where it came. */
const TYPE_SAFETY: Linter.RulesRecord = {
	"@typescript-eslint/no-unsafe-argument": "error",
	"@typescript-eslint/no-unsafe-assignment": "error",
	"@typescript-eslint/no-unsafe-call": "error",
	"@typescript-eslint/no-unsafe-member-access": "error",
	"@typescript-eslint/no-unsafe-return": "error",
	"@typescript-eslint/no-unnecessary-type-assertion": "error",
	"@typescript-eslint/no-redundant-type-constituents": "error",
	"@typescript-eslint/no-duplicate-type-constituents": "error",
	"@typescript-eslint/await-thenable": "error",
	"@typescript-eslint/no-floating-promises": "error",
	"@typescript-eslint/no-misused-promises": "error",
	"@typescript-eslint/require-await": "error",
	"@typescript-eslint/switch-exhaustiveness-check": "error",
	"@typescript-eslint/prefer-nullish-coalescing": "error",
	"@typescript-eslint/prefer-optional-chain": "error",
	"@typescript-eslint/restrict-template-expressions": ["error", {allowNumber: true}],
	"@typescript-eslint/strict-boolean-expressions": "error"
};

/** How this house documents itself: JSDoc, annotated, one line a sentence. */
const DOCUMENTATION: Linter.RulesRecord = {
	"dryer/no-prose-line-comments": "error",
	"dryer/documented-types": "error",
	"dryer/verb-first-descriptions": "error",
	"dryer/notes-are-asides": "error",
	"jsdoc/require-jsdoc": [
		"error",
		{
			minLineCount: GLANCEABLE_LINES,
			require: {ClassDeclaration: true, FunctionDeclaration: true, FunctionExpression: true, MethodDefinition: true}
		}
	],
	"jsdoc/require-description": "error",
	"jsdoc/require-param": ["error", {checkDestructuredRoots: false}],
	"jsdoc/require-param-description": "error",
	"jsdoc/require-param-name": "error",
	"jsdoc/check-param-names": ["error", {checkDestructured: false}],
	"jsdoc/require-returns": "error",
	"jsdoc/require-returns-check": "error",
	"jsdoc/require-returns-description": "error",
	"jsdoc/require-throws": "error",
	"jsdoc/require-yields": "error",
	"jsdoc/check-types": "error",
	"jsdoc/valid-types": "error",
	"jsdoc/no-blank-blocks": "error",
	"jsdoc/no-multi-asterisks": "error",
	"jsdoc/check-alignment": "error",
	"jsdoc/check-tag-names": ["error", {definedTags: ["note"]}],
	"jsdoc/empty-tags": "error",
	"jsdoc/require-asterisk-prefix": "error",
	"jsdoc/require-hyphen-before-param-description": ["error", "never"],
	"jsdoc/tag-lines": ["error", "never", {startLines: 0}],
	"jsdoc/sort-tags": "error"
};

/** The magic numbers this house allows, which are the ones that mean first, none, one and a pair. */
const MAGIC_NUMBERS: Linter.RulesRecord = {
	"no-magic-numbers": "off",
	"@typescript-eslint/no-magic-numbers": [
		"error",
		{
			ignoreNumericLiteralTypes: true,
			ignoreEnums: true,
			ignoreReadonlyClassProperties: true,
			ignore: [-1, 0, 1, 2],
			ignoreArrayIndexes: true,
			ignoreDefaultValues: true,
			ignoreClassFieldInitialValues: true,
			enforceConst: true,
			detectObjects: false
		}
	]
};

/** How this house is written, wherever a rule of its own does not already say so. */
const CODE_STYLE = [
	{
		selector: "CallExpression[callee.property.name=/^(then|catch|finally)$/]",
		message: "Use async/await instead of promise chains."
	},
	{
		selector: "NewExpression[callee.name='Promise']",
		message: "Use async/await instead of constructing promises."
	},
	{
		selector: "ContinueStatement",
		message: "Do not break out of loops."
	},
	{
		selector: "TSAsExpression > TSUnknownKeyword",
		message: "Do not cast through unknown; narrow at a boundary module instead."
	},
	{
		selector: "FunctionDeclaration > Identifier.id[name=/^(handle|on)[A-Z]/], FunctionExpression > Identifier.id[name=/^(handle|on)[A-Z]/]",
		message: "Name a function after what it does, not what it responds to."
	}
];

/** Nothing is typed as null, where a total value or an option says the same thing without the hole. */
const NO_NULL = {
	selector: "TSNullKeyword",
	message: "Do not type anything as null; use Option or a total value."
};

/**
 * Builds the rules every file answers to, with the parts a project asked for turned on.
 * @param {DryerLintOptions} options What the project said about itself
 * @returns {Linter.RulesRecord} The rules, ready to be given to as many file globs as the project has kinds of file
 */
function buildHouseRules(options: DryerLintOptions): Linter.RulesRecord {
	const restricted = options.noNull === true ? [...CODE_STYLE, NO_NULL] : CODE_STYLE;
	const allowed = new Set(options.allowNames ?? []);
	const denied = [...VAGUE_NAMES, ...(options.vagueNames ?? [])].filter(function isStillVague(name: string): boolean {
		return !allowed.has(name);
	});

	return {
		"id-denylist": ["error", ...denied],
		"id-length": ["error", {min: 2, properties: "never"}],
		"func-style": ["error", "declaration"],
		"func-names": ["error", "always"],
		"no-restricted-syntax": ["error", ...restricted],
		"dryer/one-return": "error",
		"dryer/unwrapped-comments": "error",
		"dryer/named-functions": "error",
		"dryer/named-patterns": "error",
		"dryer/theme-colours": "error",
		"dryer/top-level-functions": "error",
		"dryer/aliased-imports": ["error", options.aliases ?? DEFAULT_ALIASES],
		"dryer/array-destructuring": "warn",
		"dryer/heading-group": "warn",
		"dryer/types-directory": "warn",
		"dryer/switch-break": "error",
		"dryer/no-array-chain": "error",
		"dryer/no-repeated-search": "error",
		"dryer/no-bare-divs": "error",
		"dryer/no-hidden-classes": "error",
		"dryer/hidden-attribute": "warn",
		"dryer/logical-classes": "error",
		"dryer/natural-size": ["error", {allowMaxInline: options.allowMaxInline ?? true}],
		"dryer/no-inline-sql": options.sql === true ? "error" : "off",
		"dryer/no-nullish-union": "error",
		"dryer/no-optional-chaining": "warn",
		"dryer/function-lines": options.functionLines === true ? "error" : "off",
		...MAGIC_NUMBERS,
		...(options.cssPath === undefined ? {} : {"tailwind-canonical-classes/tailwind-canonical-classes": ["error", {cssPath: options.cssPath}]})
	};
}

/**
 * Names the Starwind rules when a project asked to be held to those components.
 * A div around a label and an input is a warning unless the project asks for an error.
 * @param {DryerLintOptions["starwind"]} starwind Whether the project asked for Starwind, and which level a field wrapper reports at
 * @returns {Linter.RulesRecord} The rules, or nothing when Starwind was not asked for
 */
function starwindRules(starwind: DryerLintOptions["starwind"]): Linter.RulesRecord {
	const enabled = starwind === true || (typeof starwind === "object" && starwind !== null);
	let rules: Linter.RulesRecord = {};

	if (enabled) {
		const field = typeof starwind === "object" && starwind !== null && starwind.field === "error" ? "error" : "warn";

		rules = {"dryer/starwind-components": "error", "dryer/starwind-field": field};
	}

	return rules;
}

/**
 * Builds the svelte layers, loading the svelte plugin and parser only for a project that has components.
 * @param {DryerLintOptions} options What the project said about itself
 * @param {Linter.RulesRecord} houseRules The rules every file answers to
 * @returns {Promise<Linter.Config[]>} The layers to add, or none when the project has no svelte in it
 */
async function buildSvelteLayers(options: DryerLintOptions, houseRules: Linter.RulesRecord): Promise<Linter.Config[]> {
	const svelte = await loadOptional<SveltePlugin>(SVELTE_PLUGIN);
	const configs = svelte.configs;

	return [
		...configs.recommended,
		...configs.prettier,
		{
			files: SVELTE_FILES,
			languageOptions: {
				parserOptions: {
					parser: tseslint.parser,
					extraFileExtensions: [".svelte"],
					svelteConfig: options.svelteConfig
				}
			},
			rules: {...houseRules, "dryer/unbroken-sentences": "error", "dryer/no-bare-divs": "error", ...starwindRules(options.starwind)}
		}
	];
}

/**
 * Builds the astro layers, loading the astro plugin and parser only for a project that has pages.
 * @param {Linter.RulesRecord} houseRules The rules every file answers to
 * @param {DryerLintOptions["starwind"]} starwind Whether native controls should be Starwind components
 * @returns {Promise<Linter.Config[]>} The layers to add, or none when the project has no astro in it
 */
async function buildAstroLayers(houseRules: Linter.RulesRecord, starwind: DryerLintOptions["starwind"]): Promise<Linter.Config[]> {
	const astro = await loadOptional<AstroPlugin>(ASTRO_PLUGIN);
	const astroParser = await loadOptional<Linter.Parser>(ASTRO_PARSER);
	const configs = astro.configs;

	return [
		...configs.recommended,
		{
			files: ASTRO_FILES,
			languageOptions: {
				parser: astroParser,
				parserOptions: {
					parser: tseslint.parser,
					extraFileExtensions: [".astro"]
				}
			},
			rules: {
				...houseRules,
				"dryer/unbroken-sentences": "error",
				"dryer/no-bare-divs": "error",
				"dryer/component-slot": "error",
				"dryer/spread-attributes": "error",
				"dryer/explicit-fragment": "error",
				"dryer/class-list": "error",
				"dryer/image-layout": "warn",
				"dryer/no-frontmatter-classes": "warn",
				...starwindRules(starwind)
			}
		}
	];
}

/**
 * Builds the HTML layers, loading the HTML parser only for a project that has HTML markup files.
 * @param {DryerLintOptions["starwind"]} starwind Whether native controls should be Starwind components
 * @returns {Promise<Linter.Config[]>} The layers to add, or none when the project has no HTML in it
 */
async function buildHtmlLayers(starwind: DryerLintOptions["starwind"]): Promise<Linter.Config[]> {
	const htmlParser = await loadOptional<Linter.Parser>(HTML_PARSER);

	return [
		{
			files: HTML_FILES,
			languageOptions: {
				parser: htmlParser
			},
			rules: {
				"dryer/no-bare-divs": "error",
				"dryer/heading-group": "warn",
				"dryer/no-hidden-classes": "error",
				"dryer/hidden-attribute": "warn",
				...starwindRules(starwind)
			}
		}
	];
}

/**
 * Builds the whole flat config a project answers to, with only the parts it asked for.
 * @param {DryerLintOptions} options What the project said about itself
 * @returns {Promise<Linter.Config[]>} The flat config, ready to be the default export of an eslint config file
 */
export async function dryerLint(options: DryerLintOptions = {}): Promise<Linter.Config[]> {
	const files = options.files ?? DEFAULT_FILES;
	const testFiles = options.testFiles ?? DEFAULT_TEST_FILES;
	const houseRules = buildHouseRules(options);
	const typed = options.typed ?? false;
	const canonical = options.cssPath === undefined ? undefined : await loadOptional<ESLint.Plugin>(CANONICAL_PLUGIN);
	const svelteLayers = options.svelte === true ? await buildSvelteLayers(options, houseRules) : [];
	const astroLayers = options.astro === true ? await buildAstroLayers(houseRules, options.starwind) : [];
	const htmlLayers = options.html === true ? await buildHtmlLayers(options.starwind) : [];
	const starwindJsx: Linter.Config[] =
		options.starwind === true || typeof options.starwind === "object"
			? [
					{
						files: ["**/*.{jsx,tsx}"],
						languageOptions: {parser: tseslint.parser, parserOptions: {ecmaFeatures: {jsx: true}}},
						rules: starwindRules(options.starwind)
					}
				]
			: [];
	const documented: Linter.Config[] =
		options.documentation === false
			? []
			: [
					{files, rules: DOCUMENTATION},
					{
						files: ["**/*.{ts,mts}"],
						rules: {
							"@typescript-eslint/explicit-function-return-type": [
								"error",
								{allowExpressions: false, allowTypedFunctionExpressions: true, allowHigherOrderFunctions: false}
							]
						}
					}
				];
	const typedLayers: Linter.Config[] =
		typed === false
			? []
			: [
					{
						files: ["**/*.ts"],
						ignores: [...SVELTE_FILES, ...ASTRO_FILES, ...HTML_FILES, ...FRAMEWORK_VIRTUAL_FILES],
						languageOptions: {
							parserOptions: {
								projectService: true,
								tsconfigRootDir: typeof typed === "object" ? typed.tsconfigRootDir : process.cwd()
							}
						},
						rules: TYPE_SAFETY
					}
				];

	return defineConfig(
		globalIgnores([...DEFAULT_IGNORES, ...(options.ignores ?? [])]),
		js.configs.recommended,
		...tseslint.configs.recommended,
		prettier,
		...svelteLayers,
		...astroLayers,
		...htmlLayers,
		...starwindJsx,
		{
			plugins: canonical === undefined ? {dryer: plugin, jsdoc} : {dryer: plugin, jsdoc, "tailwind-canonical-classes": canonical},
			settings: {jsdoc: {mode: "typescript"}},
			languageOptions: {globals: {...globals.browser, ...globals.node}},
			rules: {"no-undef": "off"}
		},
		{files, rules: houseRules},
		...documented,
		...typedLayers,
		{
			files: testFiles,
			rules: {
				"@typescript-eslint/no-explicit-any": "off",
				"id-denylist": "off",
				"no-magic-numbers": "off",
				"@typescript-eslint/no-magic-numbers": "off"
			}
		}
	) as Linter.Config[];
}

export default dryerLint;
