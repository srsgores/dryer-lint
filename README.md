# dryer-lint

The shared eslint, stylelint and prettier conventions behind a house style that three projects arrived at separately and kept writing out again.

The opinions, in one paragraph. A name is the cheapest documentation there is, so `outcome`, `data` and `item` are lint errors rather than review notes. A function that answers in one place reads top to bottom, so a second return is an error. A comment says its piece on one line, and prose belongs in a JSDoc block rather than a `//` note nothing will ever read again. A layout follows the writing rather than the screen, so `mt-4` is asked for again as `mbs-4`. And a box takes the size its content asks for: a number typed into a class or a declaration is a guess about how much text there will be, at what size the reader keeps their type, and in which language.

## Install

```sh
npm i -D github:srsgores/dryer-lint
```

Then the peers you actually use:

```sh
npm i -D eslint @eslint/js typescript-eslint eslint-config-prettier eslint-plugin-jsdoc globals jiti
npm i -D stylelint stylelint-config-tailwindcss stylelint-plugin-logical-css
npm i -D prettier
```

Optional peers, only for the frameworks you write in:

```sh
npm i -D eslint-plugin-svelte svelte-eslint-parser prettier-plugin-svelte
npm i -D eslint-plugin-astro astro-eslint-parser prettier-plugin-astro
npm i -D @html-eslint/parser
npm i -D eslint-plugin-tailwind-canonical-classes
```

## Running it: this package ships TypeScript, not JavaScript

Every file in `dryer-lint` is a `.ts` source. There is no build step and no compiled output. That has one consequence worth knowing before anything else.

Node strips types from `.ts` files on its own from 22.18 onwards, **except for files inside `node_modules`**, which it refuses with `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`. So whatever loads this package has to be something that transpiles TypeScript itself:

| Tool                      | How to load it                                                | Works out of the box     |
| ------------------------- | ------------------------------------------------------------- | ------------------------ |
| eslint                    | `eslint.config.ts`, which ESLint 10 loads through jiti        | yes, with jiti installed |
| stylelint                 | a config that imports the module through jiti (snippet below) | no, needs the jiti hop   |
| prettier                  | a config that imports the module through jiti (snippet below) | no, needs the jiti hop   |
| `dryer-lint/tailwind.css` | a plain `@import` in your stylesheet                          | yes                      |

`jiti` is a peer worth installing either way: ESLint already needs it to read a `.ts` config, and the two snippets below use it for the other two tools.

## eslint

`eslint.config.ts`:

```ts
import {dryerLint} from "dryer-lint/eslint";

export default await dryerLint({svelte: true, cssPath: "./src/app.css"});
```

`dryerLint()` is async, because it loads the svelte and astro packages only when you ask for them, and it names them through a value rather than inline so that nothing — not the runtime, and not `tsc` walking into this package from your `eslint.config.ts` — goes looking for a package you never asked for. A project with no svelte in it never needs the svelte packages installed. Turn an option on without its packages and you get a plain sentence saying which one to install, rather than a module resolution stack trace.

One caveat if you type check your own config: these are TypeScript sources and they import `node:path` and read `process.cwd()`, so a `tsc` run that walks into them needs `@types/node`. It is listed as an optional peer for that reason. `skipLibCheck` will not cover it, because these are `.ts` sources rather than `.d.ts` declarations.

### Options

Every one of them is optional.

| Option           | Default                                            | What it does                                                                                                                                                                                                                                                                                                   |
| ---------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `svelte`         | `false`                                            | Adds eslint-plugin-svelte and svelte-eslint-parser, its recommended and prettier configs, and the house rules on `.svelte`, `.svelte.ts` and `.svelte.js`, plus `dryer/unbroken-sentences` on the markup.                                                                                                      |
| `astro`          | `false`                                            | Adds eslint-plugin-astro and astro-eslint-parser for `.astro`, with the TypeScript parser on the frontmatter, the house rules, `dryer/unbroken-sentences`, and the Astro component rules (`component-slot`, `spread-attributes`, `explicit-fragment`, `class-list`, `image-layout`, `no-frontmatter-classes`). |
| `html`           | `false`                                            | Adds @html-eslint/parser for `.html` files and enforces `dryer/no-bare-divs` on HTML markup.                                                                                                                                                                                                                   |
| `typed`          | `false`                                            | Turns on the type-aware rule set with `projectService: true` on `**/*.ts`, and never on svelte or astro files, where the compiler makes linting too slow. Pass `{tsconfigRootDir}` to say where the tsconfig lives; otherwise the working directory is used.                                                   |
| `documentation`  | `true`                                             | The JSDoc rule set: `jsdoc/*`, `dryer/documented-types`, `dryer/verb-first-descriptions`, `dryer/notes-are-asides`, `dryer/no-prose-line-comments`, and `@typescript-eslint/explicit-function-return-type` on TypeScript files. `@param` and `@returns` name a strict type in braces.                          |
| `aliases`        | the twelve below                                   | The aliases `dryer/aliased-imports` asks imports to use.                                                                                                                                                                                                                                                       |
| `vagueNames`     | `[]`                                               | Names to add to the denylist on top of the built-in one.                                                                                                                                                                                                                                                       |
| `allowNames`     | `[]`                                               | Names to take **off** the denylist. The escape hatch for keys in a shape the project does not own.                                                                                                                                                                                                             |
| `ignores`        | `[]`                                               | Paths to ignore on top of the defaults.                                                                                                                                                                                                                                                                        |
| `sql`            | `false`                                            | Turns on `dryer/no-inline-sql`.                                                                                                                                                                                                                                                                                |
| `functionLines`  | `false`                                            | Turns on `dryer/function-lines`. A function declared on its own must cover at least three lines of body; otherwise put the logic in the caller or write it inline. A callback or a method is already inline and is left alone.                                                                                 |
| `starwind`       | `false`                                            | Turns on `dryer/starwind-components` as an error, and `dryer/starwind-field` as a warning, for Astro, Svelte, HTML and JSX. Pass `{field: "error"}` to make a div around a label and an input an error. Installed source under `components/starwind/` is left alone.                                           |
| `noNull`         | `false`                                            | Forbids typing anything as `null`.                                                                                                                                                                                                                                                                             |
| `allowMaxInline` | `true`                                             | Whether a cap on the inline axis (`max-w-*`, `max-inline-*`) is left alone. See the sizing section.                                                                                                                                                                                                            |
| `cssPath`        | none                                               | The project's Tailwind entry stylesheet (`@import "tailwindcss"`). Turns on `tailwind-canonical-classes`, which is fixable, so `eslint --fix` rewrites `p-[16px]` to `p-4`.                                                                                                                                    |
| `files`          | `["**/*.{js,mjs,cjs,ts,mts}"]`                     | The files the house rules apply to.                                                                                                                                                                                                                                                                            |
| `testFiles`      | `["**/*.test.ts", "**/tests/**", "acceptance/**"]` | Files held to the same style, but not to the same names: magic numbers, `any` and the denylist are relaxed.                                                                                                                                                                                                    |
| `svelteConfig`   | none                                               | Your `svelte.config.js`, handed to the svelte parser so it reads the compiler's own settings.                                                                                                                                                                                                                  |

The default aliases: `$lib` → `src/lib`, `@components` → `src/components`, `@layouts` → `src/layouts`, `@styles` → `src/styles`, `@utils` → `src/utils`, `@content` → `src/content`, `@images` → `src/images`, `@icons` → `src/icons`, `@routes` → `src/routes`, `$locales` → `src/locales`, `@tests` → `tests`, `@scripts` → `scripts`. SvelteKit's `./$types` and the eslint config file itself are always exempt.

`vagueNames` and `allowNames` pull in opposite directions and both are honoured: the denylist is the built-in list, plus everything in `vagueNames`, minus everything in `allowNames`. `allowNames` exists because `id-denylist` reports property keys, and a key is not always yours to name. An HTML `<meta content>`, an Astro `getStaticPaths` returning `params`, `items` in an @astrojs/rss feed and `item` in a schema.org `ListItem` are all shapes somebody else designed, and renaming the key is not an option:

```ts
export default await dryerLint({allowNames: ["content", "params", "items", "item"]});
```

The default ignores: `dist`, `build`, `.svelte-kit`, `.astro`, `.netlify`, `.wrangler`, `node_modules`, `playwright-report`, `test-results`, `src/locales` and `**/components/ui/**`, which is where vendored shadcn parts land.

The plugin itself is exported too, for a project that wants to assemble its own config:

```ts
import {plugin} from "dryer-lint/eslint";
```

### Documentation

`documentation: true` asks for a JSDoc block on anything longer than a glance, a description that opens with what the function does, and `@param` and `@returns` that name a strict type in braces.

`dryer/documented-types` reads those tags. `@param {string} token The class as it was written` names the type. `@param token The class as it was written` does not. `{any}`, `{unknown}` and `{*}` do not count: they name no shape a reader can check. The same tag is asked for in `.ts` and in `.js`.

### The rules

Everything below is in the `dryer` namespace.

| Rule                      | Why it exists                                                                                                                                                                                                                                        |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `one-return`              | A function that answers in one place reads top to bottom; a guard is a branch of the answer, not a jump out. A return with no enclosing function is left alone, so an astro page may `return Astro.redirect(...)` from its frontmatter.              |
| `top-level-functions`     | Functions belong at the top of the file rather than nested inside another function; single-use inline named functions (callbacks, event handlers) stay inline.                                                                                       |
| `function-lines`          | A function declared on its own has to cover at least three lines of body. Shorter than that, put the logic in the caller or write it inline. A callback or a method is already inline and is left alone. Off unless `functionLines: true`.           |
| `named-functions`         | An arrow is for the one thing only an arrow does, which is borrow `this`. Everywhere else it costs the name a reader would have looked for.                                                                                                          |
| `named-patterns`          | A regular expression written inline says what it matches only to whoever can read it back character by character.                                                                                                                                    |
| `unwrapped-comments`      | A sentence carried onto a second line is read twice: once to find where it goes, once to read it.                                                                                                                                                    |
| `no-prose-line-comments`  | Prose is documentation, and documentation is a JSDoc block the editor and the type checker can both see. Directives keep the line form.                                                                                                              |
| `verb-first-descriptions` | A function's documentation opens with what the function does, not with what category it belongs to.                                                                                                                                                  |
| `notes-are-asides`        | What a function throws belongs in `@throws`, where a reader looks for it.                                                                                                                                                                            |
| `documented-types`        | A `@param` and a `@returns` name a strict type in braces. `any`, `unknown` and `*` do not count.                                                                                                                                                     |
| `no-nullish-union`        | A union with `null` or `undefined` has not named the shape. Make the parameter optional, or name the value that is always there.                                                                                                                     |
| `no-optional-chaining`    | `?.` treats a missing value as normal. Shape the input so the read is `node.name`. A warning.                                                                                                                                                        |
| `unbroken-sentences`      | A sentence on the screen says its piece on one line. Half a sentence also reads like a whole one, which is how a missing translation hides.                                                                                                          |
| `theme-colours`           | A colour written by hand belongs to nothing, so it cannot answer to the theme.                                                                                                                                                                       |
| `aliased-imports`         | `../../components/` is a guess at where the reader is sitting today; an alias names the place itself. Fixable.                                                                                                                                       |
| `array-destructuring`     | Destructuring names the element where it is drawn out, and keeps the index from drifting silently. A warning.                                                                                                                                        |
| `types-directory`         | A shape the application shares belongs where every part of it can find it. A `Props` declared in a `.astro` or `.svelte` file is exempt, because a component's props describe that one component and nothing else can share them. A warning.         |
| `switch-break`            | A `break` belongs to a switch; in a loop it hides the condition that actually ends the loop.                                                                                                                                                         |
| `no-array-chain`          | Chaining two array walks reads the list twice for two jobs; fold them into one `flatMap` or `reduce`. A `map` before `find` or `some` walks it all before the search may stop; test inside it, or begin with `.values()`.                            |
| `no-repeated-search`      | Searching a list that never changes for a key reads it again each time; build a `Map`, a `Set` or a table by that key once. A list that changes, and a search that runs once while the file loads, are left alone.                                   |
| `no-bare-divs`            | A `<div>` with no attributes says nothing about what it holds, how it looks, or why it exists. The only place HTML gives a bare div semantic meaning is inside a `<dl>`, where it groups `<dt>` and `<dd>` pairs.                                    |
| `no-hidden-classes`       | The Tailwind `hidden` class sets `display: none`, removing content from screen readers as well as the screen. Enforces `sr-only` and `not-sr-only`, or the `hidden` attribute if content must be hidden completely.                                  |
| `hidden-attribute`        | The HTML `hidden` attribute removes an element from the accessibility tree, so screen readers will not announce it. A warning.                                                                                                                       |
| `heading-group`           | Headings followed by paragraphs belong in an `<hgroup>` rather than a generic wrapper. A warning.                                                                                                                                                    |
| `component-slot`          | An Astro component that cannot take children is a page written in the wrong place. Requires a default `<slot />`. Pages under `pages/` are exempt.                                                                                                   |
| `spread-attributes`       | An Astro component must rest leftover props as `...attributes` or `...rest` and spread that same name onto an element. Pages under `pages/` are exempt.                                                                                              |
| `explicit-fragment`       | The shorthand `<>` hides from search; Astro components write `<Fragment>` instead.                                                                                                                                                                   |
| `class-list`              | A ternary, `\|\|` or `&&` in `class={...}` belongs in Astro's `class:list`. A bare identifier is prop forwarding and is left alone.                                                                                                                  |
| `image-layout`            | Astro's `<Image>` and `<Picture>` should carry `inferSize` and a responsive `layout` so Astro generates `srcset` and `sizes`. A warning.                                                                                                             |
| `no-frontmatter-classes`  | A hard-coded class string in the frontmatter belongs on the element. Props and imports are left alone. A warning.                                                                                                                                    |
| `no-inline-sql`           | A query written inline hides from highlighters, formatters and linters. Off unless `sql: true`.                                                                                                                                                      |
| `starwind-components`     | A native control, a link styled as `btn` or `button`, a `<dialog>`, or `role="alert"` / `role="alertdialog"` / `role="dialog"` should be the Starwind component. The editor suggestion rewrites the tag. Off unless `starwind` is set.               |
| `starwind-field`          | A `<div>` around a label and an input should be `<Field>`, `<FieldLabel>` and `<FieldControl>`. Several controls ask for `<FieldSet>` and `<FieldGroup>`; a checkbox or radio asks for `<FieldItem>`. A warning unless `starwind: {field: "error"}`. |
| `logical-classes`         | A class name is a stylesheet written where stylelint cannot see it, so the physical utilities get asked for again by their logical names.                                                                                                            |
| `natural-size`            | A box takes the size its content asks for. See below.                                                                                                                                                                                                |

On top of those, the house config sets `id-denylist` (the two projects' vague-name lists put together), `id-length` at 2 with properties exempt, `func-style: declaration`, `func-names: always`, `@typescript-eslint/no-magic-numbers` with `-1`, `0`, `1` and `2` allowed, and `no-restricted-syntax` for promise `.then`/`.catch`/`.finally` chains, `new Promise`, `continue`, casting through `unknown`, and functions named `handleX` or `onX` after what they respond to rather than what they do.

When `cssPath` is set, `tailwind-canonical-classes/tailwind-canonical-classes` is on as well. It is not in the `dryer` namespace, because it is somebody else's rule; it is the one that makes `eslint --fix` rewrite a class into the name Tailwind itself would have chosen. It reads a Svelte `class`, a JSX `className`, and the string arguments to `cn` and `clsx`; an Astro `class` is not among those.

### Hardened natural sizing

`dryer/natural-size` reads every string that can hold class names and reports three things, on **both** axes.

**Pinned sizes.** `h-*`, `min-h-*`, `max-h-*`, `block-*`, `min-block-*`, `max-block-*`, `w-*`, `min-w-*`, `inline-*` and `min-inline-*` are reported when the value is a fixed length: a spacing step like `64`, the `px` step, or an arbitrary value in `px`, `rem` or `em`.

**Both axes at once.** Any `size-*` is reported. An icon takes its size from the text beside it, which is what the `icon` utility in `dryer-lint/tailwind.css` is for; anything else is sized on the inline axis with `aspect-square`.

**Pixels.** Any `[0-9]px` inside a class string is reported, wherever it sits.

What stays allowed:

- `full`, `auto`, `fit`, `min`, `max`, `screen` and `0`
- viewport units: `svh`, `dvh`, `lvh`, `svw`, `dvw`, `lvw`
- fractions and percentages: `inline-1/2`, `h-[50%]`
- arbitrary values that measure something: `h-[50dvh]`, `w-[calc(100%-2rem)]`
- custom properties: `h-(--measured)`, `h-[var(--measured)]`

`max-w-*` and `max-inline-*` stay allowed by default, because a reading measure bounds a column of text rather than sizing a box. Pass `allowMaxInline: false` to forbid those as well. Note that the block-axis caps, `max-h-*` and `max-block-*`, are **not** exempt: a cap on the block axis is still a guess at how much content there will be.

The same rule is enforced on stylesheets by `dryer/natural-size` on the stylelint side, on declarations and inside `@apply`, and on `style` attributes (and Svelte `style:` directives) by the eslint rule.

## stylelint

Stylelint loads its config with plain Node, which will not strip types from a file in `node_modules`, so the config goes through jiti.

`stylelint.config.ts`:

```ts
import {createJiti} from "jiti";
import type {Config} from "stylelint";

const jiti = createJiti(import.meta.url);
const loaded = await jiti.import<{default: Config}>("dryer-lint/stylelint");

export default loaded.default;
```

`stylelint.config.mjs` works the same way if you would rather not have a TypeScript config file:

```js
import {createJiti} from "jiti";

const jiti = createJiti(import.meta.url);
const {default: config} = await jiti.import("dryer-lint/stylelint");

export default config;
```

`extends: ["dryer-lint/stylelint"]` and a plain `import config from "dryer-lint/stylelint"` both resolve correctly but fail to load, for the `node_modules` reason above. The jiti hop is the way in until this package ships compiled output or Node lifts that restriction.

What the config is:

- `stylelint-config-tailwindcss` and `stylelint-plugin-logical-css/configs/recommended` do the logical-property work on declarations. Nothing here reimplements a table somebody else maintains.
- `unit-disallowed-list: ["px"]`, because a pixel is a decision about somebody else's screen.
- `color-no-hex`, because a colour written by hand belongs to nothing.
- `function-disallowed-list` for `rgb`, `rgba`, `hsl`, `hsla`, `hwb`, `lab` and `lch`, because theme colours are written in oklch, which spaces lightness evenly by eye.
- `dryer/natural-size`, which reports `width`, `height`, `inline-size`, `block-size`, `min-width`, `min-height`, `min-inline-size`, `min-block-size`, `max-height` and `max-block-size` whose value is a fixed length or a bare `--spacing(16)`, and the same class names inside `@apply`. `max-width` and `max-inline-size` are allowed unless you pass `[true, {allowMaxInline: false}]`.
- `dryer/no-pixel-classes`, which catches a pixel length hiding inside a class name that `@apply` was given, where `unit-disallowed-list` cannot see it.

## prettier

`prettier.config.ts`:

```ts
import {createJiti} from "jiti";
import type {Config} from "prettier";

const jiti = createJiti(import.meta.url);
const loaded = await jiti.import<{prettierConfig: (options?: Config) => Config}>("dryer-lint/prettier");

export default loaded.prettierConfig({svelte: true});
```

`prettierConfig({svelte, astro, ...overrides})` returns:

```json
{
	"useTabs": true,
	"tabWidth": 4,
	"semi": true,
	"singleQuote": false,
	"trailingComma": "none",
	"bracketSpacing": false,
	"bracketSameLine": true,
	"arrowParens": "always",
	"singleAttributePerLine": false,
	"proseWrap": "preserve",
	"printWidth": 160,
	"endOfLine": "lf"
}
```

`svelte: true` adds `prettier-plugin-svelte` and the `*.svelte` parser override; `astro: true` adds `prettier-plugin-astro` and the `*.astro` override. Anything else you pass is spread last, so it wins.

## The stylesheet

The lint rules ask for class names Tailwind does not ship. This is where they come from.

```css
@import "tailwindcss";
@import "dryer-lint/tailwind.css";
```

It defines the block-axis and shorthand spacing utilities (`mbs`, `mbe`, `mbl`, `mli`, the negative margins and the auto margins), the scroll offsets (`scroll-mbs`, `scroll-mbe`, `scroll-mbl`, `scroll-mli`, `scroll-pbs`, `scroll-pbe`, `scroll-pbl`, `scroll-pli`), the insets and gaps (`inset-bs`, `inset-be`, `inset-bl`, `inset-li` with their `-auto` and `-full` forms, `gap-bl`, `gap-li`), sibling spacing and rules (`space-bs`, `space-is`, `divide-bs`, `divide-is`), inline sizing (`inline-*`, `min-inline-*`, `max-inline-*` with the whole keyword set Tailwind's `w`, `min-w` and `max-w` take), `block-full`, the borders on both axes (`border-bs`, `border-be`, `border-bl`, `border-s`, `border-e`, `border-li`), the block-edge radii (`rounded-bs`, `rounded-be`) and `icon`.

The borders and the sibling rules take a width in steps, an arbitrary length or a colour, the way their physical counterparts do: `border-bs-2`, `border-bs-[0.2rem]`, `border-bs-red-500`, `border-bs-accent` (any `--color-*` theme token), `border-s-2`, `border-li-red-500`, `divide-bs-2` and `divide-is-red-500` all resolve.

**Both axes count in rem.** Tailwind counts a border width in whole pixels, on the block axis and the inline one alike; this file counts it in sixteenths of a rem, so `border-bs-2` and `border-s-2` are both twice the hairline rather than two of somebody else's device pixels, and a border two hairlines across the text is two hairlines down it as well. Tailwind 4 ships `border-bs`, `border-be`, `border-s` and `border-e` itself; this file restates them after, so the rem width is the one that lands while Tailwind's own `border-*-style` still applies. `border-bl`, `border-li` and the whole `divide-bs`/`divide-is` family Tailwind does not ship at all. Every class named here was compiled with the real `@tailwindcss/cli` (4.3.3) and checked against the declarations it emitted.

Every keyword class the rule can recommend is covered by a test, so `mx-auto` is never answered with an `mli-auto` that generates nothing. The widths and colours are covered the same way. The one deliberate gap left is the pixel family: there is no `mbs-px`, because a class that is both logical and a pixel is not an improvement, and `dryer/natural-size` answers `mt-px` by asking for a spacing step instead. A viewport width keeps Tailwind's spelling in the class name (`inline-dvw`, from `w-dvw`) but is measured on the inline axis with `dvi`, which is the axis the text actually runs along.

There is no `block-*` sizing utility, on purpose. `block-full` is the one exception, for a box filling a parent that was already bounded by something else.

## Developing this package

`npm test` runs eslint's `RuleTester` over every rule, through the real svelte and astro parsers for the ones that read markup, stylelint's `lint()` API over the two stylelint plugins, and the whole config over a fixtures directory. `npm run lint` lints this package with its own config and its own stylesheet with its own stylelint config. `npm run check` type checks with `tsc`, and `npm run format:check` checks the formatting with the config it ships.

One dependency detail is worth knowing before you run anything: `typescript-eslint` 8 refuses to load when `require("typescript")` resolves to TypeScript 7, so the root `typescript` is 6 and TypeScript 7 is installed alongside it under the alias `typescript-native`, which is what `npm run check` runs. When typescript-eslint supports TypeScript 7, the alias and the `check` script collapse back into a plain `tsc --noEmit`.

Three places turn a house rule off, each because the thing the rule forbids is the subject rather than the style: the class tables in `lib/classes.ts`, the names eslint's and stylelint's own report APIs own (`data`, `result`, `value`), and the tests, whose fixtures are written colours, inline patterns and physical class names on purpose.

## Licence

MIT. See `LICENSE`.
