/** What a search such as `find` is handed to hold each element against. */
import type {ArrowFunctionExpression, FunctionExpression} from "estree";

/** A function written where it is handed over. */
export type Comparison = ArrowFunctionExpression | FunctionExpression;
