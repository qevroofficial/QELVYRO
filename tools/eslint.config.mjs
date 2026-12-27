import g from 'globals';
export default [{files:['**/*.js'],ignores:['**/vendor/**'],languageOptions:{ecmaVersion:2022,sourceType:'script',globals:{...g.browser,...g.serviceworker,QV:'readonly',QVCore:'readonly'}},rules:{'no-undef':'error','no-dupe-keys':'error','no-unreachable':'error','no-redeclare':'error'}}];
