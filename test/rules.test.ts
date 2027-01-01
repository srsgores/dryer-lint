/** Every rule this package writes itself, put to eslint's own rule tester. */
import {describe, it} from "node:test";
import {RuleTester} from "eslint";
import tseslint from "typescript-eslint";
import aliasedImports from "#eslint/rules/aliased-imports.ts";
import arrayDestructuring from "#eslint/rules/array-destructuring.ts";
import documentedTypes from "#eslint/rules/documented-types.ts";
import functionLines from "#eslint/rules/function-lines.ts";
import headingGroup from "#eslint/rules/heading-group.ts";
import hiddenAttribute from "#eslint/rules/hidden-attribute.ts";
import logicalClasses from "#eslint/rules/logical-classes.ts";
import namedFunctions from "#eslint/rules/named-functions.ts";
import namedPatterns from "#eslint/rules/named-patterns.ts";
import naturalSize from "#eslint/rules/natural-size.ts";
import noArrayChain from "#eslint/rules/no-array-chain.ts";
import noBareDivs from "#eslint/rules/no-bare-divs.ts";
import noHiddenClasses from "#eslint/rules/no-hidden-classes.ts";
import noInlineSql from "#eslint/rules/no-inline-sql.ts";
import noNullishUnion from "#eslint/rules/no-nullish-union.ts";
import noOptionalChaining from "#eslint/rules/no-optional-chaining.ts";
import noProseLineComments from "#eslint/rules/no-prose-line-comments.ts";
import noRepeatedSearch from "#eslint/rules/no-repeated-search.ts";
import notesAreAsides from "#eslint/rules/notes-are-asides.ts";
import oneReturn from "#eslint/rules/one-return.ts";
import switchBreak from "#eslint/rules/switch-break.ts";
import themeColours from "#eslint/rules/theme-colours.ts";
import topLevelFunctions from "#eslint/rules/top-level-functions.ts";
import typesDirectory from "#eslint/rules/types-directory.ts";
import unwrappedComments from "#eslint/rules/unwrapped-comments.ts";
import verbFirstDescriptions from "#eslint/rules/verb-first-descriptions.ts";

RuleTester.describe = describe;
RuleTester.it = it;

/** Plain modules, which is what most of the rules read. */
const script = new RuleTester({languageOptions: {ecmaVersion: 2024, sourceType: "module"}});

/** TypeScript modules, for the rules that only have anything to say about types. */
const typescript = new RuleTester({
	languageOptions: {parser: tseslint.parser, ecmaVersion: 2024, sourceType: "module"}
});

script.run("function-lines", functionLines, {
	valid: [
		"function enough(left, right) {\n\tconst total = left + right;\n\tconst doubled = total * 2;\n\treturn doubled;\n}",
		"function wrapped(text) {\n\treturn text\n\t\t.trim()\n\t\t.toLowerCase();\n}",
		"records.map(function toName(record) { return record.name; });",
		"const tools = {run: function runTool() { return true; }};"
	],
	invalid: [
		{code: "function short(left) {\n\treturn left;\n}", errors: [{messageId: "short", data: {name: "short"}}]},
		{code: "function two(left) {\n\tconst doubled = left;\n\treturn doubled;\n}", errors: [{messageId: "short", data: {name: "two"}}]},
		{code: "const short = function taken(left) { return left; };", errors: [{messageId: "short", data: {name: "taken"}}]},
		{code: "const short = (left) => left;", errors: [{messageId: "short", data: {name: "short"}}]},
		{code: "export default function () { return 1; }", errors: [{messageId: "shortUnnamed"}]}
	]
});

script.run("one-return", oneReturn, {
	valid: [
		"function only() { let answer = 1; if (answer) { answer = 2; } return answer; }",
		"function guarded() { let answer = 0; try { answer = 1; return answer; } finally { close(); } }",
		"const redirect = Astro.redirect('/in');"
	],
	invalid: [
		{code: "function twice(ask) { if (ask) { return 1; } return 2; }", errors: [{messageId: "earlyReturn"}, {messageId: "tooManyReturns"}]},
		{code: "function early(ask) { if (ask) { return 1; } doSomething(); }", errors: [{messageId: "earlyReturn"}]}
	]
});

script.run("unwrapped-comments", unwrappedComments, {
	valid: ["/** One sentence, finished. */\nconst one = 1;", "/**\n * One sentence.\n * Another sentence.\n */\nconst two = 2;"],
	invalid: [
		{code: "/**\n * A sentence that carries\n * onto the next line.\n */\nconst three = 3;", errors: [{messageId: "wrapped"}]},
		{code: `/** ${"a".repeat(150)} */\nconst four = 4;`, errors: [{messageId: "long"}]}
	]
});

script.run("named-functions", namedFunctions, {
	valid: ["const bound = {run() { return () => this.name; }};", "records.map(function toName(record) { return record.name; });"],
	invalid: [{code: "records.map((record) => record.name);", errors: [{messageId: "unnamed"}]}]
});

script.run("named-patterns", namedPatterns, {
	valid: ["const TRAILING_SPACE = /\\s+$/;\nif (TRAILING_SPACE.test(line)) { report(); }"],
	invalid: [{code: "if (/\\s+$/.test(line)) { report(); }", errors: [{messageId: "unnamed"}]}]
});

script.run("theme-colours", themeColours, {
	valid: [{code: 'const brand = "#ff0000";', filename: "app.css"}, 'const brand = "var(--brand)";'],
	invalid: [
		{code: 'const brand = "#ff0000";', filename: "page.ts", errors: [{messageId: "written"}]},
		{code: "const brand = `rgb(1 2 3)`;", filename: "page.ts", errors: [{messageId: "written"}]}
	]
});

script.run("aliased-imports", aliasedImports, {
	valid: [
		{code: 'import {one} from "$lib/one.ts";', filename: "src/routes/page.ts"},
		{code: 'import {Load} from "./$types";', filename: "src/routes/page.ts"},
		{code: 'import config from "./elsewhere.ts";', filename: "src/pages/page.ts"},
		{code: 'import {dryerLint} from "../eslint/index.ts";', filename: "eslint.config.ts"}
	],
	invalid: [
		{
			code: 'import {one} from "../lib/one.ts";',
			filename: "src/routes/page.ts",
			output: 'import {one} from "$lib/one.ts";',
			errors: [{messageId: "useAlias"}]
		},
		{
			code: 'import {two} from "../../tests/two.ts";',
			filename: "src/deep/page.ts",
			options: [[{prefix: "tests", alias: "@tests"}]],
			output: 'import {two} from "@tests/two.ts";',
			errors: [{messageId: "useAlias"}]
		},
		{
			code: 'import {readNode} from "../../lib/nodes.ts";',
			filename: "eslint/rules/no-bare-divs.ts",
			errors: [{messageId: "noRelative"}]
		},
		{
			code: 'import {something} from "../unaliased/module.ts";',
			filename: "src/deep/page.ts",
			errors: [{messageId: "noRelative"}]
		}
	]
});

script.run("array-destructuring", arrayDestructuring, {
	valid: ["const [first] = list;", "const found = list[index];"],
	invalid: [{code: "const first = list[0];", errors: [{messageId: "destructure"}]}]
});

typescript.run("types-directory", typesDirectory, {
	valid: [
		{code: "interface Shape { side: number; }", filename: "src/types/shape.ts"},
		{code: "type Shape = {side: number};", filename: "src/app.d.ts"}
	],
	invalid: [
		{code: "interface Shape { side: number; }", filename: "src/page.ts", errors: [{messageId: "typesDirectory"}]},
		{code: "interface Props { title: string; }", filename: "src/page.ts", errors: [{messageId: "typesDirectory"}]}
	]
});

script.run("switch-break", switchBreak, {
	valid: ["switch (kind) { case 1: break; default: break; }", "const found = list.find(function isReady(one) { return one.ready; });"],
	invalid: [{code: "for (const one of list) { break; }", errors: [{messageId: "outsideSwitch"}]}]
});

script.run("no-array-chain", noArrayChain, {
	valid: [
		"const names = list.flatMap(function toNames(one) { return one.names; });",
		"const names = list.map(toName).join(', ');",
		"const home = roots.find(holdsFile);",
		"const face = sizes.values().map(toFace).find(isSmall);",
		"const order = list.filter(isReady).toSorted(byName).map(toName);",
		"const name = list.flatMap(toNames).find(isLong);",
		"const place = list.filter(isReady).findIndex(isActing);"
	],
	invalid: [
		{code: "const names = list.filter(isReady).map(toName);", errors: [{messageId: "chained", data: {inner: "filter", outer: "map"}}]},
		{code: "const home = roots.map(toPath).find(isThere);", errors: [{messageId: "searched", data: {inner: "map", outer: "find"}}]},
		{code: "const face = Object.values(sizes).map(toFace).find(isSmall);", errors: [{messageId: "searched"}]},
		{code: "const place = list.map(toName).findIndex(isLong);", errors: [{messageId: "searched"}]},
		{code: "const isAnyLong = list.filter(isReady).some(isLong);", errors: [{messageId: "searched"}]},
		{code: "const areAllLong = list.flatMap(toNames).every(isLong);", errors: [{messageId: "searched"}]}
	]
});

script.run("no-repeated-search", noRepeatedSearch, {
	valid: [
		"const chips = new Map(rows); function read(id) { return chips.get(id); }",
		"import {chips} from './chips.ts'; const cannon = chips.find(({id}) => id === 'cannon');",
		"function read(chips, id) { return chips.find((chip) => chip.id === id); }",
		"function read(id) { const chips = load(); return chips.find((chip) => chip.id === id); }",
		"const waiting = []; function read(id) { return waiting.find((chip) => chip.id === id); }",
		"let chips = load(); function read(id) { return chips.find((chip) => chip.id === id); }",
		"const levels = [1, 5]; function read(points) { return levels.find((least) => points >= least); }",
		"const levels = [1, 2]; function read(written) { return levels.find((level) => level === written); }",
		"const chips = load(); function read(id) { return chips.find((chip) => chip.id === id && chip.isOpen); }",
		"const chips = load(); function read() { return chips.find((chip) => chip.id === chip.base); }"
	],
	invalid: [
		{
			code: "import {chips} from './chips.ts'; function read(id) { return chips.find((chip) => chip.id === id); }",
			errors: [{messageId: "repeated", data: {list: "chips"}}]
		},
		{code: "const chips = load(); function read(id) { return chips.some(({id: own}) => id === own); }", errors: [{messageId: "repeated"}]},
		{code: "export const chips = [first]; function read(id) { return chips.findIndex((chip) => chip.id === id); }", errors: [{messageId: "repeated"}]},
		{code: "const parcels = load(); function read(name) { return parcels.find(({names}) => names.includes(name)); }", errors: [{messageId: "repeated"}]},
		{
			code: "const chips = load(); function read(id) { return chips.find(function isIt(chip) { return chip.id === id; }); }",
			errors: [{messageId: "repeated"}]
		},
		{code: "const chips = load(); ids.map((id) => chips.find((chip) => chip.id === id));", errors: [{messageId: "repeated"}]}
	]
});

script.run("no-inline-sql", noInlineSql, {
	valid: ['const note = "chosen from the menu";', 'import statement from "./query.surql";'],
	invalid: [
		{code: 'const query = "SELECT * FROM invoice";', errors: [{messageId: "inlineSql"}]},
		{code: "const query = `UPDATE invoice SET paid = true`;", errors: [{messageId: "inlineSql"}]}
	]
});

script.run("no-prose-line-comments", noProseLineComments, {
	valid: ["// eslint-disable-next-line no-undef\nconst one = 1;", "/** A note, said properly. */\nconst two = 2;"],
	invalid: [{code: "// a note in passing\nconst three = 3;", errors: [{messageId: "notDocumentation"}]}]
});

script.run("verb-first-descriptions", verbFirstDescriptions, {
	valid: ["/** Builds one row of the table. */\nfunction buildRow() {}", "/** A table of rows. */\nconst rows = [];"],
	invalid: [
		{code: "/** A helper for the table. */\nfunction buildRow() {}", errors: [{messageId: "notAVerb"}]},
		{code: "/** Returns one row. */\nfunction buildRow() {}", errors: [{messageId: "saysTheReturn"}]}
	]
});

script.run("notes-are-asides", notesAreAsides, {
	valid: ["/**\n * Builds a row.\n * @note The order follows the header.\n */\nfunction buildRow() {}"],
	invalid: [{code: "/**\n * Builds a row.\n * @note Throws when the header is missing.\n */\nfunction buildRow() {}", errors: [{messageId: "noteThrows"}]}]
});

script.run("logical-classes", logicalClasses, {
	valid: [
		'const classes = "mbs-4 pli-2 inset-bs-0 rounded-bs-lg text-start";',
		'const corner = "bottom-start";',
		'const nearly = "text-lefty";',
		'const prop = {position: "bottom-right"};'
	],
	invalid: [
		{code: 'const classes = "mt-4";', errors: [{messageId: "physical", data: {explanation: "mt-4 is a physical property; use mbs-4"}}]},
		{code: 'const classes = "md:hover:-ml-2";', errors: [{messageId: "physical", data: {explanation: "md:hover:-ml-2 is a physical property; use -ms-2"}}]},
		{code: 'const classes = "text-left";', errors: [{messageId: "physical", data: {explanation: "text-left is a physical alignment; use text-start"}}]},
		{code: 'const classes = "divide-y";', errors: [{messageId: "physical", data: {explanation: "divide-y is a physical property; use divide-bs"}}]},
		{code: 'const classes = "border-x-2";', errors: [{messageId: "physical", data: {explanation: "border-x-2 is a physical property; use border-li-2"}}]},
		{code: 'const classes = "border-y";', errors: [{messageId: "physical", data: {explanation: "border-y is a physical property; use border-bl"}}]},
		{code: "const classes = `w-[3rem]`;", errors: [{messageId: "physical", data: {explanation: "w-[3rem] is a physical property; use inline-[3rem]"}}]}
	]
});

script.run("natural-size", naturalSize, {
	valid: [
		'const classes = "block-full inline-full h-dvh max-inline-prose min-inline-0";',
		'const classes = "h-[50vh] inline-1/2 h-(--measured) max-w-prose";',
		'const classes = "h-full w-auto h-screen";'
	],
	invalid: [
		{code: 'const classes = "h-64";', errors: [{messageId: "pinned"}]},
		{code: 'const classes = "min-block-[3rem]";', errors: [{messageId: "pinned"}]},
		{code: 'const classes = "max-h-96";', errors: [{messageId: "pinned"}]},
		{code: 'const classes = "inline-12";', errors: [{messageId: "pinned"}]},
		{code: 'const classes = "size-4";', errors: [{messageId: "pinned"}]},
		{code: 'const classes = "gap-[3px]";', errors: [{messageId: "pinned"}]},
		{code: 'const classes = "max-inline-64";', options: [{allowMaxInline: false}], errors: [{messageId: "pinned"}]}
	]
});

/** JSX modules, for the rules that inspect tags and markup written in JavaScript. */
const jsx = new RuleTester({
	languageOptions: {
		ecmaVersion: 2024,
		sourceType: "module",
		parserOptions: {ecmaFeatures: {jsx: true}}
	}
});

jsx.run("natural-size in style attributes", naturalSize, {
	valid: [
		{code: 'const element = <div style="inline-size: 100%; block-size: 50dvh;"></div>;'},
		{code: 'const element = <div style={{inlineSize: "100%", blockSize: "50dvh"}}></div>;'}
	],
	invalid: [
		{
			code: 'const element = <div style="inline-size: 2.25rem; block-size: 2.25rem;"></div>;',
			errors: [{messageId: "pinned"}, {messageId: "pinned"}]
		},
		{
			code: 'const element = <div style={{inlineSize: "2.25rem", blockSize: "2.25rem"}}></div>;',
			errors: [{messageId: "pinned"}, {messageId: "pinned"}]
		}
	]
});

jsx.run("no-bare-divs", noBareDivs, {
	valid: [
		{code: 'const element = <div className="card"></div>;'},
		{code: 'const element = <div id="card"></div>;'},
		{code: "const element = <div {...props}></div>;"},
		{code: "const element = <div hidden></div>;"},
		{code: "const element = <dl><div><dt>Term</dt><dd>Def</dd></div></dl>;"},
		{code: "const element = <dl>{records.map(record => <div><dt>{record.title}</dt><dd>{record.detail}</dd></div>)}</dl>;"},
		{code: "const element = <dl><><div><dt>Term</dt><dd>Def</dd></div></></dl>;"},
		{code: "const element = <dl><div></div></dl>;"},
		{code: "const element = <Div></Div>;"},
		{code: "const element = <section><span>Hello</span></section>;"}
	],
	invalid: [
		{code: "const element = <div></div>;", errors: [{messageId: "bareDiv"}]},
		{code: "const element = <div />;", errors: [{messageId: "bareDiv"}]},
		{code: "const element = <main><div></div></main>;", errors: [{messageId: "bareDiv"}]},
		{code: "const element = <dl><div><div></div></div></dl>;", errors: [{messageId: "bareDiv"}]},
		{code: "const element = <dl><dt>Term</dt><dd><div></div></dd></dl>;", errors: [{messageId: "bareDiv"}]}
	]
});

jsx.run("heading-group", headingGroup, {
	valid: [
		{code: "const element = <hgroup><h1>Title</h1><p>Subtitle</p></hgroup>;"},
		{code: "const element = <hgroup><h1>Title</h1><h2>Subtitle</h2></hgroup>;"},
		{code: "const element = <div><h1>Title</h1></div>;"},
		{code: "const element = <div><p>First paragraph</p><p>Second paragraph</p></div>;"},
		{code: "const element = <div><p>Subtitle</p><h1>Title</h1></div>;"},
		{code: "const element = <div><h1>Title</h1><p>Subtitle</p><button>Action</button></div>;"},
		{code: "const element = <div>Hello <h1>Title</h1><p>Subtitle</p></div>;"},
		{code: "const element = <Header><h1>Title</h1><p>Subtitle</p></Header>;"}
	],
	invalid: [
		{
			code: "const element = <div><h1>Title</h1><p>Subtitle</p></div>;",
			errors: [{messageId: "preferHgroup", data: {tag: "div"}}]
		},
		{
			code: "const element = <header><h1>Title</h1><p>Subtitle</p></header>;",
			errors: [{messageId: "preferHgroup", data: {tag: "header"}}]
		},
		{
			code: "const element = <section><h1>Title</h1><h2>Subtitle</h2></section>;",
			errors: [{messageId: "preferHgroup", data: {tag: "section"}}]
		},
		{
			code: 'const element = <div className="hero"><h1>Title</h1><p>One</p><p>Two</p></div>;',
			errors: [{messageId: "preferHgroup", data: {tag: "div"}}]
		},
		{
			code: "const element = <div><h1>Title</h1><h2>Sub 1</h2><h3>Sub 2</h3><p>Desc</p></div>;",
			errors: [{messageId: "preferHgroup", data: {tag: "div"}}]
		}
	]
});

script.run("top-level-functions", topLevelFunctions, {
	valid: [
		"function topLevel() { return 1; }",
		"export function exportedTopLevel() { return 1; }",
		"export default function defaultTopLevel() { return 1; }",
		"function run() { records.map(function toName(record) { return record.name; }); }",
		"function init() { container.addEventListener('click', function onClick(event) { handle(); }); }",
		"function makeStep() { return function step(x) { return x + 1; }; }",
		"const tools = { run: function runTool() { return true; } };",
		"(function iife() { return true; })();"
	],
	invalid: [
		{
			code: "function outer() { function inner() {} }",
			errors: [{messageId: "nested", data: {name: "inner"}}]
		},
		{
			code: "function outer() { const helper = function helper() {}; }",
			errors: [{messageId: "nested", data: {name: "helper"}}]
		},
		{
			code: "function outer() { const helper = () => {}; }",
			errors: [{messageId: "nested", data: {name: "helper"}}]
		},
		{
			code: "class Worker { work() { function subWork() {} } }",
			errors: [{messageId: "nested", data: {name: "subWork"}}]
		},
		{
			code: "function outer() { let fn; fn = function fn() {}; }",
			errors: [{messageId: "nested", data: {name: "fn"}}]
		}
	]
});

script.run("documented-types", documentedTypes, {
	valid: [
		"/**\n * Reads one token.\n * @param {string} token The class as it was written\n * @returns {boolean} True when the token is a button class\n */\nfunction isButton(token) { return false; }",
		"/**\n * @param {Record<string, string>} options The project options\n * @returns {string} The rendered line\n */\nfunction render(options) { return ''; }",
		"/** A note, with no tags. */\nconst note = 1;"
	],
	invalid: [
		{
			code: "/**\n * @param token The class as it was written\n * @returns True when the token is a button class\n */\nfunction isButton(token) { return false; }",
			errors: [{messageId: "missingParam", data: {name: "token"}}, {messageId: "missingReturns"}]
		},
		{
			code: "/**\n * @param {any} token The class\n * @returns {*} True when it matches\n */\nfunction isButton(token) { return false; }",
			errors: [{messageId: "looseType"}, {messageId: "looseType"}]
		},
		{
			code: "/**\n * @param {string | any} token The class\n */\nfunction isButton(token) { return false; }",
			errors: [{messageId: "looseType", data: {written: "string | any"}}]
		},
		{
			code: "/**\n * @param {unknown} node The element\n * @returns {unknown[]} The children\n */\nfunction read(node) { return []; }",
			errors: [
				{messageId: "looseType", data: {written: "unknown"}},
				{messageId: "looseType", data: {written: "unknown[]"}}
			]
		}
	]
});

jsx.run("no-hidden-classes in JSX", noHiddenClasses, {
	valid: [
		{code: 'const element = <div className="sr-only"></div>;'},
		{code: 'const element = <div className="not-sr-only"></div>;'},
		{code: 'const element = <input type="hidden" />;'},
		{code: 'const element = <div className="overflow-hidden"></div>;'},
		{code: 'const element = <div className="backface-hidden"></div>;'}
	],
	invalid: [
		{code: 'const element = <div className="hidden"></div>;', errors: [{messageId: "noHiddenClass", data: {token: "hidden"}}]},
		{code: 'const element = <div className="sm:hidden"></div>;', errors: [{messageId: "noHiddenClass", data: {token: "sm:hidden"}}]},
		{code: 'const element = <div class="hidden"></div>;', errors: [{messageId: "noHiddenClass", data: {token: "hidden"}}]}
	]
});

script.run("no-optional-chaining", noOptionalChaining, {
	valid: ["const name = node.name;", "const ran = node && node.run();"],
	invalid: [
		{code: "const name = node?.name;", errors: [{messageId: "optionalChain"}]},
		{code: "const ran = node?.run();", errors: [{messageId: "optionalChain"}]},
		{code: "const name = node?.[key];", errors: [{messageId: "optionalChain"}]}
	]
});

typescript.run("no-nullish-union", noNullishUnion, {
	valid: [
		"function read(node: {name: string}): string { return node.name; }",
		"function read(node?: {name: string}): string { return node ? node.name : ''; }",
		"/** @param {string} name The name */\nfunction read(name: string): string { return name; }"
	],
	invalid: [
		{code: "function read(node: {name: string} | null): string { return ''; }", errors: [{messageId: "nullishUnion", data: {hole: "null"}}]},
		{code: "function read(node: {name: string} | undefined): string { return ''; }", errors: [{messageId: "nullishUnion", data: {hole: "undefined"}}]},
		{
			code: "/** @param {string | null} name The name */\nfunction read(name: string): string { return name; }",
			errors: [{messageId: "nullishUnion", data: {hole: "null"}}]
		}
	]
});

jsx.run("hidden-attribute", hiddenAttribute, {
	valid: [
		{code: "const element = <div></div>;"},
		{code: 'const element = <div className="sr-only"></div>;'},
		{code: "const element = <div hidden={false}></div>;"}
	],
	invalid: [
		{code: "const element = <div hidden></div>;", errors: [{messageId: "hiddenAttribute"}]},
		{code: "const element = <div hidden={true}></div>;", errors: [{messageId: "hiddenAttribute"}]},
		{code: 'const element = <div hidden="until-found"></div>;', errors: [{messageId: "hiddenAttribute"}]},
		{code: "const element = <div hidden={shouldHide}></div>;", errors: [{messageId: "hiddenAttribute"}]}
	]
});
