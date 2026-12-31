import js from "@eslint/js";
import globals from "globals";
export default [
 {files:["**/*.{js,jsx,mjs,cjs}"],languageOptions:{parserOptions:{ecmaFeatures:{jsx:true}},globals:{...globals.browser,...globals.node}},rules:{...js.configs.recommended.rules,"no-unused-vars":["error",{varsIgnorePattern:"^[A-Z]",args:"none"}]}},
];
