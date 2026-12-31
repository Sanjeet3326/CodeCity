import {defineConfig} from "vite";
export default defineConfig({
 build: {rolldownOptions:{output:{codeSplitting:{groups:[
 {name:"three-core",test:/three[\\/]build[\\/]three\.core/,priority:30},
 {name:"three-renderer",test:/node_modules[\\/]three[\\/]/,priority:20},
 {name:"react",test:/node_modules[\\/](react|react-dom|scheduler)[\\/]/,priority:15},
 {name:"parser",test:/node_modules[\\/]acorn[\\/]/}
 ]}}}}
})
