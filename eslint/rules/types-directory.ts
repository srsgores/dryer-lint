/**
 * A type or interface names a shape the application shares across its parts.
 * Defined where it is used, it hides from other screens that need the same shape.
 * Put it in the types directory so every part of the application finds it in one place.
 * A component's own `Props` is the exception, since it describes this one component and nothing else can share it.
 */
import type {Rule} from "eslint";

/** A backslash, which is how Windows writes the separator between one directory and the next. */
const WINDOWS_SEPARATOR: RegExp = /\\/g;

/** A file that sits inside a types directory, at whatever depth. */
const TYPES_DIRECTORY_PATTERN: RegExp = /(?:^|\/)types(?:\/|$)/;

/** An ambient declaration file, which has to declare the shapes of its environment. */
const AMBIENT_DECLARATIONS_PATTERN: RegExp = /\.d\.ts$/;

/** A single-file component, where the props a component takes are declared beside the markup that reads them. */
const COMPONENT_FILE_PATTERN: RegExp = /\.(?:astro|svelte)$/;

/** What a component calls the shape of its own props, which both astro and svelte read by that name. */
const COMPONENT_PROPS = "Props";

/**
 * Asks about one declared shape, unless it is the props of the component it stands in.
 * @param {Rule.RuleContext} context The rule context
 * @param {Rule.Node} node The interface or type declaration
 */
function inspectDeclaration(context: Rule.RuleContext, node: unknown): void {
	const declaration = node as Rule.Node;
	const declared = (declaration as {id?: {name?: string}}).id?.name;
	const normalized = context.filename.replace(WINDOWS_SEPARATOR, "/");
	const componentProps = COMPONENT_FILE_PATTERN.test(normalized) && declared === COMPONENT_PROPS;

	if (!componentProps) {
		context.report({node: declaration, messageId: "typesDirectory"});
	}
}

/** Keeps the shapes an application shares in one place, where every part of it can find them. */
const rule: Rule.RuleModule = {
	meta: {
		type: "suggestion",
		docs: {description: "Keeps interfaces and types in the types directory"},
		messages: {
			typesDirectory: "Define interfaces and types in the types directory"
		},
		schema: []
	},

	/**
	 * Watches a file for a shape declared somewhere other than the types directory.
	 * @param {Rule.RuleContext} context The rule context eslint hands the rule
	 * @returns {Rule.RuleListener} The visitor eslint runs over the program
	 */
	create: function checkTypeDeclarations(context: Rule.RuleContext): Rule.RuleListener {
		const normalized = context.filename.replace(WINDOWS_SEPARATOR, "/");
		const exempt = TYPES_DIRECTORY_PATTERN.test(normalized) || AMBIENT_DECLARATIONS_PATTERN.test(normalized);
		let visitors: Rule.RuleListener = {};

		if (!exempt) {
			visitors = {
				TSInterfaceDeclaration: function checkInterface(node: unknown): void {
					inspectDeclaration(context, node);
				},
				TSTypeAliasDeclaration: function checkTypeAlias(node: unknown): void {
					inspectDeclaration(context, node);
				}
			};
		}

		return visitors;
	}
};

export default rule;
