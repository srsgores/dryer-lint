/** The class and sentence rules read through the real svelte and astro parsers, since markup is where class names live. */
import {describe, it} from "node:test";
import {RuleTester} from "eslint";
import htmlParser from "@html-eslint/parser";
import * as astroParser from "astro-eslint-parser";
import svelteParser from "svelte-eslint-parser";
import tseslint from "typescript-eslint";
import headingGroup from "#eslint/rules/heading-group.ts";
import hiddenAttribute from "#eslint/rules/hidden-attribute.ts";
import logicalClasses from "#eslint/rules/logical-classes.ts";
import naturalSize from "#eslint/rules/natural-size.ts";
import noRepeatedSearch from "#eslint/rules/no-repeated-search.ts";
import noBareDivs from "#eslint/rules/no-bare-divs.ts";
import starwindComponents, {fieldRule as starwindField} from "#eslint/rules/starwind-components.ts";
import noHiddenClasses from "#eslint/rules/no-hidden-classes.ts";
import typesDirectory from "#eslint/rules/types-directory.ts";
import unbrokenSentences from "#eslint/rules/unbroken-sentences.ts";

RuleTester.describe = describe;
RuleTester.it = it;

/** Svelte components, read by the parser svelte projects actually use. */
const svelte = new RuleTester({
	languageOptions: {parser: svelteParser, parserOptions: {parser: tseslint.parser, ecmaVersion: 2024, sourceType: "module"}}
});

/** Astro pages, read by the parser astro projects actually use. */
const astro = new RuleTester({
	languageOptions: {parser: astroParser, parserOptions: {parser: tseslint.parser, extraFileExtensions: [".astro"], ecmaVersion: 2024, sourceType: "module"}}
});

/** HTML markup files, read by the parser html projects use. */
const html = new RuleTester({
	languageOptions: {parser: htmlParser}
});

svelte.run("logical-classes in svelte", logicalClasses, {
	valid: [{filename: "Card.svelte", code: '<div class="mbs-4 pli-2 rounded-bs-lg"></div>'}],
	invalid: [
		{
			filename: "Card.svelte",
			code: '<div class="mt-4 pl-2"></div>',
			errors: [
				{messageId: "physical", data: {explanation: "mt-4 is a physical property; use mbs-4"}},
				{messageId: "physical", data: {explanation: "pl-2 is a physical property; use ps-2"}}
			]
		},
		{
			filename: "Card.svelte",
			code: "<div class:mr-2={tight}></div>",
			errors: [{messageId: "physical", data: {explanation: "mr-2 is a physical property; use me-2"}}]
		}
	]
});

svelte.run("no-repeated-search in svelte", noRepeatedSearch, {
	valid: [
		{
			filename: "Card.svelte",
			code: "<script>const chips = $derived(load(page)); const open = $derived(chips.find((chip) => chip.id === chosen));</script>"
		},
		{
			filename: "Card.svelte",
			code: "<script>const {chips} = $props(); const open = $derived(chips.find((chip) => chip.id === chosen));</script>"
		}
	],
	invalid: [
		{
			filename: "Card.svelte",
			code: "<script>const chips = load(); const open = $derived(chips.find((chip) => chip.id === chosen));</script>",
			errors: [{messageId: "repeated"}]
		},
		{
			filename: "Card.svelte",
			code: "<script>const chips = load();</script><p>{chips.find((chip) => chip.id === chosen).label}</p>",
			errors: [{messageId: "repeated"}]
		}
	]
});

svelte.run("natural-size in svelte", naturalSize, {
	valid: [
		{filename: "Card.svelte", code: '<div class="block-full inline-full max-inline-prose"></div>'},
		{filename: "Card.svelte", code: '<div style="inline-size: 100%; block-size: 50dvh;"></div>'}
	],
	invalid: [
		{filename: "Card.svelte", code: '<div class="h-64"></div>', errors: [{messageId: "pinned"}]},
		{filename: "Card.svelte", code: '<img class="size-6" alt="" />', errors: [{messageId: "pinned"}]},
		{
			filename: "Card.svelte",
			code: '<div style="inline-size: 2.25rem; block-size: 2.25rem;"></div>',
			errors: [
				{
					messageId: "pinned",
					data: {
						explanation:
							"inline-size pins an element to a fixed inline size; let it take its natural size, or bound it with a viewport unit or a measured custom property"
					}
				},
				{
					messageId: "pinned",
					data: {
						explanation:
							"block-size pins an element to a fixed block size; let it take its natural size, or bound it with a viewport unit or a measured custom property"
					}
				}
			]
		},
		{
			filename: "Card.svelte",
			code: '<div style:inline-size="2.25rem" style:block-size="2.25rem"></div>',
			errors: [{messageId: "pinned"}, {messageId: "pinned"}]
		}
	]
});

svelte.run("unbroken-sentences in svelte", unbrokenSentences, {
	valid: [{filename: "Card.svelte", code: "<p>One sentence on one line.</p>"}],
	invalid: [
		{
			filename: "Card.svelte",
			code: "<p>\n\tA sentence that carries\n\tonto the next line.\n</p>",
			errors: [{messageId: "wrapped"}]
		}
	]
});

astro.run("logical-classes in astro", logicalClasses, {
	valid: [{filename: "index.astro", code: '---\nconst title = "Home";\n---\n<div class="mbs-4 pli-2">{title}</div>'}],
	invalid: [
		{
			filename: "index.astro",
			code: '---\nconst title = "Home";\n---\n<div class="mt-4">{title}</div>',
			errors: [{messageId: "physical", data: {explanation: "mt-4 is a physical property; use mbs-4"}}]
		}
	]
});

astro.run("natural-size in astro", naturalSize, {
	valid: [{filename: "index.astro", code: '---\n---\n<div class="block-full inline-1/2"></div>'}],
	invalid: [
		{filename: "index.astro", code: '---\n---\n<div class="max-h-[400px]"></div>', errors: [{messageId: "pinned"}]},
		{
			filename: "index.astro",
			code: '---\n---\n<div style="inline-size: 2.25rem; block-size: 2.25rem;"></div>',
			errors: [{messageId: "pinned"}, {messageId: "pinned"}]
		}
	]
});

astro.run("unbroken-sentences in astro", unbrokenSentences, {
	valid: [{filename: "index.astro", code: "---\n---\n<p>One sentence on one line.</p>"}],
	invalid: [
		{
			filename: "index.astro",
			code: "---\n---\n<p>\n\tA sentence that carries\n\tonto the next line.\n</p>",
			errors: [{messageId: "wrapped"}]
		}
	]
});

svelte.run("types-directory in svelte", typesDirectory, {
	valid: [{filename: "Card.svelte", code: '<script lang="ts">\n\tinterface Props {\n\t\ttitle: string;\n\t}\n</script>'}],
	invalid: [
		{
			filename: "Card.svelte",
			code: '<script lang="ts">\n\tinterface Invoice {\n\t\ttotal: number;\n\t}\n</script>',
			errors: [{messageId: "typesDirectory"}]
		}
	]
});

astro.run("types-directory in astro", typesDirectory, {
	valid: [{filename: "index.astro", code: "---\ninterface Props {\n\ttitle: string;\n}\n---\n<h1></h1>"}],
	invalid: [
		{
			filename: "index.astro",
			code: "---\ninterface Invoice {\n\ttotal: number;\n}\n---\n<h1></h1>",
			errors: [{messageId: "typesDirectory"}]
		},
		{
			filename: "index.astro",
			code: "---\ntype Props = {title: string};\ntype Invoice = {total: number};\n---\n<h1></h1>",
			errors: [{messageId: "typesDirectory"}]
		}
	]
});

svelte.run("no-bare-divs in svelte", noBareDivs, {
	valid: [
		{filename: "Card.svelte", code: '<div class="card"></div>'},
		{filename: "Card.svelte", code: "<div class:active={true}></div>"},
		{filename: "Card.svelte", code: "<div bind:this={anchor}></div>"},
		{filename: "Card.svelte", code: "<div on:click={run}></div>"},
		{filename: "Card.svelte", code: "<div {...props}></div>"},
		{filename: "Card.svelte", code: "<dl><div><dt>Term</dt><dd>Definition</dd></div></dl>"},
		{filename: "Card.svelte", code: "<dl>{#each records as record}<div><dt>{record.title}</dt><dd>{record.detail}</dd></div>{/each}</dl>"},
		{filename: "Card.svelte", code: "<dl>{#if visible}<div><dt>Term</dt><dd>Definition</dd></div>{/if}</dl>"}
	],
	invalid: [
		{filename: "Card.svelte", code: "<div></div>", errors: [{messageId: "bareDiv"}]},
		{filename: "Card.svelte", code: "<main><div></div></main>", errors: [{messageId: "bareDiv"}]},
		{filename: "Card.svelte", code: "<dl><dt>Term</dt><dd><div></div></dd></dl>", errors: [{messageId: "bareDiv"}]},
		{filename: "Card.svelte", code: "<dl><div><div></div></div></dl>", errors: [{messageId: "bareDiv"}]}
	]
});

astro.run("no-bare-divs in astro", noBareDivs, {
	valid: [
		{filename: "index.astro", code: '---\n---\n<div class="card"></div>'},
		{filename: "index.astro", code: '---\n---\n<div id="card"></div>'},
		{filename: "index.astro", code: "---\n---\n<dl><div><dt>Term</dt><dd>Definition</dd></div></dl>"},
		{filename: "index.astro", code: "---\n---\n<dl>{records.map(record => <div><dt>{record.title}</dt><dd>{record.detail}</dd></div>)}</dl>"}
	],
	invalid: [
		{filename: "index.astro", code: "---\n---\n<div></div>", errors: [{messageId: "bareDiv"}]},
		{filename: "index.astro", code: "---\n---\n<main><div></div></main>", errors: [{messageId: "bareDiv"}]},
		{filename: "index.astro", code: "---\n---\n<dl><dt>Term</dt><dd><div></div></dd></dl>", errors: [{messageId: "bareDiv"}]},
		{filename: "index.astro", code: "---\n---\n<dl><div><div></div></div></dl>", errors: [{messageId: "bareDiv"}]}
	]
});

html.run("no-bare-divs in html", noBareDivs, {
	valid: [
		{filename: "index.html", code: '<div class="card"></div>'},
		{filename: "index.html", code: '<div id="card"></div>'},
		{filename: "index.html", code: "<dl><div><dt>Term</dt><dd>Definition</dd></div></dl>"},
		{filename: "index.html", code: '<dl><div class="group"><dt>Term</dt><dd>Definition</dd></div></dl>'}
	],
	invalid: [
		{filename: "index.html", code: "<div></div>", errors: [{messageId: "bareDiv"}]},
		{filename: "index.html", code: "<main><div></div></main>", errors: [{messageId: "bareDiv"}]},
		{filename: "index.html", code: "<dl><dt>Term</dt><dd><div></div></dd></dl>", errors: [{messageId: "bareDiv"}]},
		{filename: "index.html", code: "<dl><div><div></div></div></dl>", errors: [{messageId: "bareDiv"}]}
	]
});

svelte.run("heading-group in svelte", headingGroup, {
	valid: [
		{filename: "Card.svelte", code: "<hgroup><h1>Title</h1><p>Subtitle</p></hgroup>"},
		{filename: "Card.svelte", code: "<div><h1>Title</h1></div>"},
		{filename: "Card.svelte", code: "<Card><h1>Title</h1><p>Subtitle</p></Card>"}
	],
	invalid: [
		{
			filename: "Card.svelte",
			code: "<div><h1>Title</h1><p>Subtitle</p></div>",
			errors: [{messageId: "preferHgroup", data: {tag: "div"}}]
		},
		{
			filename: "Card.svelte",
			code: "<header><h1>Title</h1><h2>Subtitle</h2></header>",
			errors: [{messageId: "preferHgroup", data: {tag: "header"}}]
		}
	]
});

astro.run("heading-group in astro", headingGroup, {
	valid: [
		{filename: "index.astro", code: "---\n---\n<hgroup><h1>Title</h1><p>Subtitle</p></hgroup>"},
		{filename: "index.astro", code: "---\n---\n<div><h1>Title</h1></div>"}
	],
	invalid: [
		{
			filename: "index.astro",
			code: "---\n---\n<div><h1>Title</h1><p>Subtitle</p></div>",
			errors: [{messageId: "preferHgroup", data: {tag: "div"}}]
		},
		{
			filename: "index.astro",
			code: "---\n---\n<header><h1>Title</h1><p>Subtitle</p></header>",
			errors: [{messageId: "preferHgroup", data: {tag: "header"}}]
		}
	]
});

html.run("heading-group in html", headingGroup, {
	valid: [
		{filename: "index.html", code: "<hgroup><h1>Title</h1><p>Subtitle</p></hgroup>"},
		{filename: "index.html", code: "<div><h1>Title</h1></div>"}
	],
	invalid: [
		{
			filename: "index.html",
			code: "<div><h1>Title</h1><p>Subtitle</p></div>",
			errors: [{messageId: "preferHgroup", data: {tag: "div"}}]
		},
		{
			filename: "index.html",
			code: "<header><h1>Title</h1><h2>Subtitle</h2><p>Description</p></header>",
			errors: [{messageId: "preferHgroup", data: {tag: "header"}}]
		}
	]
});

svelte.run("no-hidden-classes in svelte", noHiddenClasses, {
	valid: [
		{filename: "Card.svelte", code: '<div class="sr-only"></div>'},
		{filename: "Card.svelte", code: '<div class="not-sr-only"></div>'},
		{filename: "Card.svelte", code: '<input type="hidden" />'},
		{filename: "Card.svelte", code: '<div class="overflow-hidden"></div>'}
	],
	invalid: [
		{
			filename: "Card.svelte",
			code: '<div class="hidden"></div>',
			errors: [{messageId: "noHiddenClass", data: {token: "hidden"}}]
		},
		{
			filename: "Card.svelte",
			code: "<div class:hidden={isClosed}></div>",
			errors: [{messageId: "noHiddenClass", data: {token: "hidden"}}]
		}
	]
});

astro.run("no-hidden-classes in astro", noHiddenClasses, {
	valid: [
		{filename: "index.astro", code: '---\n---\n<div class="sr-only"></div>'},
		{filename: "index.astro", code: '---\n---\n<input type="hidden" />'}
	],
	invalid: [
		{
			filename: "index.astro",
			code: '---\n---\n<div class="hidden"></div>',
			errors: [{messageId: "noHiddenClass", data: {token: "hidden"}}]
		},
		{
			filename: "index.astro",
			code: '---\n---\n<div class="sm:hidden"></div>',
			errors: [{messageId: "noHiddenClass", data: {token: "sm:hidden"}}]
		}
	]
});

html.run("no-hidden-classes in html", noHiddenClasses, {
	valid: [
		{filename: "index.html", code: '<div class="sr-only"></div>'},
		{filename: "index.html", code: '<input type="hidden">'}
	],
	invalid: [
		{
			filename: "index.html",
			code: '<div class="hidden"></div>',
			errors: [{messageId: "noHiddenClass", data: {token: "hidden"}}]
		}
	]
});

svelte.run("hidden-attribute in svelte", hiddenAttribute, {
	valid: [
		{filename: "Card.svelte", code: "<div></div>"},
		{filename: "Card.svelte", code: '<div class="sr-only"></div>'},
		{filename: "Card.svelte", code: "<div hidden={false}></div>"}
	],
	invalid: [
		{filename: "Card.svelte", code: "<div hidden></div>", errors: [{messageId: "hiddenAttribute"}]},
		{filename: "Card.svelte", code: "<div {hidden}></div>", errors: [{messageId: "hiddenAttribute"}]},
		{filename: "Card.svelte", code: "<div hidden={true}></div>", errors: [{messageId: "hiddenAttribute"}]}
	]
});

astro.run("hidden-attribute in astro", hiddenAttribute, {
	valid: [
		{filename: "index.astro", code: "---\n---\n<div></div>"},
		{filename: "index.astro", code: "---\n---\n<div hidden={false}></div>"}
	],
	invalid: [
		{
			filename: "index.astro",
			code: "---\n---\n<div hidden></div>",
			errors: [{messageId: "hiddenAttribute"}]
		},
		{
			filename: "index.astro",
			code: '---\n---\n<div hidden="until-found"></div>',
			errors: [{messageId: "hiddenAttribute"}]
		}
	]
});

html.run("hidden-attribute in html", hiddenAttribute, {
	valid: [{filename: "index.html", code: "<div></div>"}],
	invalid: [{filename: "index.html", code: "<div hidden></div>", errors: [{messageId: "hiddenAttribute"}]}]
});

/** JSX modules, which is where React writes className. */
const jsx = new RuleTester({
	languageOptions: {
		parser: tseslint.parser,
		parserOptions: {ecmaFeatures: {jsx: true}, ecmaVersion: 2024, sourceType: "module"}
	}
});

astro.run("starwind-components in astro", starwindComponents, {
	valid: [
		{filename: "index.astro", code: "---\n---\n<Button>Save</Button>"},
		{filename: "index.astro", code: '---\n---\n<div><label for="email">Email</label><input name="email" /></div>'},
		{filename: "index.astro", code: "---\n---\n<Input />"},
		{filename: "index.astro", code: '---\n---\n<input type="hidden" />'},
		{filename: "index.astro", code: '---\n---\n<a href="/in">In</a>'},
		{filename: "index.astro", code: "---\n---\n<Alert>Hi</Alert>"},
		{filename: "index.astro", code: "---\n---\n<Dialog><p>Hi</p></Dialog>"},
		{filename: "src/components/starwind/button/Button.astro", code: "---\n---\n<button>Save</button>"}
	],
	invalid: [
		{
			filename: "index.astro",
			code: "---\n---\n<button>Save</button>",
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "---\n---\n<Button>Save</Button>"}]}]
		},
		{
			filename: "index.astro",
			code: '---\n---\n<input type="email" />',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: '---\n---\n<Input type="email" />'}]}]
		},
		{
			filename: "index.astro",
			code: '---\n---\n<input type="checkbox" />',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: '---\n---\n<Checkbox type="checkbox" />'}]}]
		},
		{
			filename: "index.astro",
			code: '---\n---\n<input type="radio" />',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: '---\n---\n<RadioGroupItem type="radio" />'}]}]
		},
		{
			filename: "index.astro",
			code: '---\n---\n<a class="btn" href="/in">In</a>',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: '---\n---\n<Button href="/in">In</Button>'}]}]
		},
		{
			filename: "index.astro",
			code: '---\n---\n<a class="button">Go</a>',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "---\n---\n<Button>Go</Button>"}]}]
		},
		{
			filename: "index.astro",
			code: '---\n---\n<a class="btn primary" href="/in">In</a>',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: '---\n---\n<Button class="primary" href="/in">In</Button>'}]}]
		},
		{
			filename: "index.astro",
			code: "---\n---\n<dialog><p>Hi</p></dialog>",
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "---\n---\n<Dialog><p>Hi</p></Dialog>"}]}]
		},
		{
			filename: "index.astro",
			code: '---\n---\n<div role="alert">Hi</div>',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "---\n---\n<Alert>Hi</Alert>"}]}]
		},
		{
			filename: "index.astro",
			code: '---\n---\n<div role="alertdialog">Hi</div>',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "---\n---\n<AlertDialog>Hi</AlertDialog>"}]}]
		},
		{
			filename: "index.astro",
			code: '---\n---\n<label for="email">Email</label>',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: '---\n---\n<Label for="email">Email</Label>'}]}]
		},
		{
			filename: "index.astro",
			code: "---\n---\n<textarea></textarea>",
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "---\n---\n<Textarea></Textarea>"}]}]
		},
		{
			filename: "index.astro",
			code: "---\n---\n<select></select>",
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "---\n---\n<Select></Select>"}]}]
		}
	]
});

svelte.run("starwind-components in svelte", starwindComponents, {
	valid: [
		{filename: "Card.svelte", code: "<Button>Save</Button>"},
		{filename: "Card.svelte", code: '<a href="/in">In</a>'},
		{filename: "src/components/starwind/button/Button.svelte", code: "<button>Save</button>"}
	],
	invalid: [
		{
			filename: "Card.svelte",
			code: "<button>Save</button>",
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "<Button>Save</Button>"}]}]
		},
		{
			filename: "Card.svelte",
			code: '<a class="btn" href="/in">In</a>',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: '<Button href="/in">In</Button>'}]}]
		},
		{
			filename: "Card.svelte",
			code: "<a class:btn={open}>Go</a>",
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "<Button class:btn={open}>Go</Button>"}]}]
		},
		{
			filename: "Card.svelte",
			code: '<div role="alert">Hi</div>',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "<Alert>Hi</Alert>"}]}]
		}
	]
});

html.run("starwind-components in html", starwindComponents, {
	valid: [
		{filename: "index.html", code: '<a href="/in">In</a>'},
		{filename: "index.html", code: '<input type="hidden">'}
	],
	invalid: [
		{
			filename: "index.html",
			code: "<button>Save</button>",
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "<Button>Save</Button>"}]}]
		},
		{
			filename: "index.html",
			code: "<dialog><p>Hi</p></dialog>",
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "<Dialog><p>Hi</p></Dialog>"}]}]
		},
		{
			filename: "index.html",
			code: '<div role="alertdialog">Hi</div>',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "<AlertDialog>Hi</AlertDialog>"}]}]
		},
		{
			filename: "index.html",
			code: '<a class="button" href="/in">In</a>',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: '<Button href="/in">In</Button>'}]}]
		}
	]
});

jsx.run("starwind-components in jsx", starwindComponents, {
	valid: [
		{filename: "Form.tsx", code: "const view = <Button>Save</Button>;"},
		{filename: "Form.tsx", code: 'const view = <a href="/in">In</a>;'}
	],
	invalid: [
		{
			filename: "Form.tsx",
			code: 'const view = <a className="btn" href="/in">In</a>;',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: 'const view = <Button href="/in">In</Button>;'}]}]
		},
		{
			filename: "Form.tsx",
			code: "const view = <input />;",
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "const view = <Input />;"}]}]
		},
		{
			filename: "Form.tsx",
			code: 'const view = <div role="dialog">Hi</div>;',
			errors: [{messageId: "useStarwind", suggestions: [{messageId: "replaceWith", output: "const view = <Dialog>Hi</Dialog>;"}]}]
		}
	]
});

astro.run("starwind-field in astro", starwindField, {
	valid: [
		{filename: "index.astro", code: '---\n---\n<Field name="email"><FieldLabel>Email</FieldLabel><FieldControl name="email" /></Field>'},
		{filename: "index.astro", code: "---\n---\n<div><p>No control here.</p></div>"},
		{filename: "index.astro", code: '---\n---\n<div><input name="email" /></div>'}
	],
	invalid: [
		{
			filename: "index.astro",
			code: '---\n---\n<div><label for="email">Email</label><input id="email" name="email" type="email" /></div>',
			errors: [
				{
					messageId: "useField",
					suggestions: [
						{
							messageId: "replaceField",
							output: '---\n---\n<Field name="email"><FieldLabel for="email">Email</FieldLabel><FieldControl id="email" name="email" type="email" /></Field>'
						}
					]
				}
			]
		},
		{
			filename: "index.astro",
			code: "---\n---\n<div><div><label>Email</label><input /></div></div>",
			errors: [
				{
					messageId: "useField",
					suggestions: [{messageId: "replaceField", output: "---\n---\n<div><Field><FieldLabel>Email</FieldLabel><FieldControl /></Field></div>"}]
				}
			]
		},
		{
			filename: "index.astro",
			code: '---\n---\n<div><label>Yes</label><input type="checkbox" /></div>',
			errors: [{messageId: "useFieldItem"}]
		},
		{
			filename: "index.astro",
			code: '---\n---\n<div><label>Name</label><input name="given" /><input name="family" /></div>',
			errors: [{messageId: "useFieldSet"}]
		}
	]
});

svelte.run("starwind-field in svelte", starwindField, {
	valid: [{filename: "Form.svelte", code: "<Field><FieldLabel>Email</FieldLabel><FieldControl /></Field>"}],
	invalid: [
		{
			filename: "Form.svelte",
			code: '<div><Label>Email</Label><Input name="email" /></div>',
			errors: [
				{
					messageId: "useField",
					suggestions: [
						{messageId: "replaceField", output: '<Field name="email"><FieldLabel>Email</FieldLabel><FieldControl name="email" /></Field>'}
					]
				}
			]
		}
	]
});

html.run("starwind-field in html", starwindField, {
	valid: [{filename: "index.html", code: "<div><p>Note</p></div>"}],
	invalid: [
		{
			filename: "index.html",
			code: '<div><label for="email">Email</label><input name="email"></div>',
			errors: [
				{
					messageId: "useField",
					suggestions: [
						{messageId: "replaceField", output: '<Field name="email"><FieldLabel for="email">Email</FieldLabel><FieldControl name="email"></Field>'}
					]
				}
			]
		}
	]
});
