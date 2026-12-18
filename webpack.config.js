const defaultConfig = require( '@wordpress/scripts/config/webpack.config' );
const path = require( 'path' );

// The plugin loads build/scripts.js and build/scripts.css (includes/functions/print-issue.php).
module.exports = {
	...defaultConfig,
	entry: {
		scripts: path.resolve( process.cwd(), 'assets/js/src', 'scripts.js' ),
	},
};
