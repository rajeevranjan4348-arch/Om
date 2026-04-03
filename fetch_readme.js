const fetch = require('node-fetch');
fetch('https://raw.githubusercontent.com/qwibitai/nanoclaw/main/README.md')
  .then(res => res.text())
  .then(text => console.log(text.substring(0, 1000)));
