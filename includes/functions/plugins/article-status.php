<?php
/**
 * Handles the article status functionality
 *
 * @package eight-day-week
 */

namespace Eight_Day_Week\Plugins\Article_Status;

use Eight_Day_Week\Core;
use Eight_Day_Week\User_Roles as User;

// Exit if accessed directly.
defined( 'ABSPATH' ) || exit;

/**
 * A function that returns the fully qualified namespace of a given function.
 *
 * @param string $func The name of the function.
 * @return string The fully qualified namespace of the function.
 */
function ns( $func ) {
	return __NAMESPACE__ . "\\$func";
}

/**
 * Sets up article status by registering actions and filters.
 *
 * @throws \Exception Throws an exception if something goes wrong during the setup.
 * @return void
 */
function setup() {

	add_action(
		'Eight_Day_Week\Core\plugin_init',
		static function () {
			register_taxonomy();

			add_filter( 'Eight_Day_Week\Articles\article_columns', ns( 'filter_article_columns_article_status' ), 0 );
			add_filter( 'Eight_Day_Week\Articles\article_columns', ns( 'filter_article_columns_article_images' ), 0 );
			add_filter( 'Eight_Day_Week\Articles\article_meta_article_status', ns( 'filter_article_meta_article_status' ), 10, 2 );

			add_action( 'Eight_Day_Week\Admin_Menu_Page\admin_menu', ns( 'admin_menu' ) );

			add_action( 'edw_sections_top', ns( 'output_bulk_article_status_editor' ) );
			add_action( 'wp_ajax_pp-bulk-edit-article-statuses', ns( 'bulk_edit_article_statuses_ajax' ) );
		}
	);
}

/**
 * Register the Article Status taxonomy
 *
 * @return void
 */
function register_taxonomy() {
	$labels = array(
		'name'          => __( 'Article Status', 'eight-day-week-print-workflow' ),
		'singular_name' => __( 'Article Statuses', 'eight-day-week-print-workflow' ),
		'all_items'     => __( 'Article Statuses', 'eight-day-week-print-workflow' ),
		'edit_item'     => __( 'Edit Article Status', 'eight-day-week-print-workflow' ),
		'view_item'     => __( 'View Article Status', 'eight-day-week-print-workflow' ),
		'update_item'   => __( 'Update Article Status', 'eight-day-week-print-workflow' ),
		'add_new_item'  => __( 'Add New Article Status', 'eight-day-week-print-workflow' ),
		'new_item_name' => __( 'New Article Status', 'eight-day-week-print-workflow' ),
		'search_items'  => __( 'Search Article Status', 'eight-day-week-print-workflow' ),
		'not_found'     => __( 'No Article Statuses found', 'eight-day-week-print-workflow' ),
	);

	$args = array(
		'labels'             => $labels,
		// Only for the backend.
		'public'             => false,
		// Don't show under posts menu.
		// As of WP 4.4, setting show_ui to false yields "You are not allowed to manage these items.".
		'show_ui'            => true,
		'show_in_menu'       => false,
		'show_in_nav_menus'  => false,
		// Don't show on posts.
		'show_in_quick_edit' => false,
		// Don't show on posts.
		'meta_box_cb'        => false,
		// Don't show on posts.
		'show_admin_column'  => false,
		// Don't allow front end querying.
		'query_var'          => false,
		// Don't allow front end rewriting.
		'rewrite'            => false,
		'capabilities'       => array(
			'manage_terms' => 'manage_' . EDW_PRINT_ISSUE_CPT,
			'edit_terms'   => 'manage_' . EDW_PRINT_ISSUE_CPT,
			'delete_terms' => 'manage_' . EDW_PRINT_ISSUE_CPT,
			'assign_terms' => 'create_' . EDW_PRINT_ISSUE_CPT,
		),
	);

	\register_taxonomy( EDW_ARTICLE_STATUS_TAX, 'post', $args );
}

/**
 * Adds a submenu page to the admin menu.
 *
 * @return void
 */
function admin_menu() {
	// Note that the &amp; is important.
	// It is required to stay in line with how edit-tags.php
	// builds the global $submenu_file, which is checked against
	// to determine whether or not the active submenu gets a "current" CSS class.
	add_submenu_page(
		EDW_ADMIN_MENU_SLUG,
		__( 'Article Statuses', 'eight-day-week-print-workflow' ),
		__( 'Article Statuses', 'eight-day-week-print-workflow' ),
		'manage_print-issue',
		'edit-tags.php?taxonomy=' . EDW_ARTICLE_STATUS_TAX . '&amp;post_type=print-issue'
	);
}

/**
 * Add Article Status to print issue table columns
 *
 * @param array<string, string> $columns Incoming print issue table columns.
 *
 * @return array<string, string> Modified columns
 */
function filter_article_columns_article_status( $columns ) {
	$status = array(
		'article_status' => __( 'Article Status', 'eight-day-week-print-workflow' ),
	);

	$title_offset = array_search( 'title', array_keys( $columns ), true );
	if ( $title_offset ) {
		$end     = $status + array_slice( $columns, $title_offset + 1, null );
		$columns = array_slice( $columns, 0, $title_offset + 1 ) + $end;
	} else {
		$columns += $status;
	}

	return $columns;
}

/**
 * Add Images to print issue table columns
 *
 * @param array<string, string> $columns Incoming print issue table columns.
 *
 * @return array<string, string> Modified columns
 */
function filter_article_columns_article_images( $columns ) {
	$status = array(
		'post_img_num' => __( 'Images', 'eight-day-week-print-workflow' ),
	);

	/* put after char_count when available */
	$title_offset = array_search( 'char_count', array_keys( $columns ), true );
	if ( $title_offset ) {
		$end     = $status + array_slice( $columns, $title_offset + 1, null );
		$columns = array_slice( $columns, 0, $title_offset + 1 ) + $end;
	} else {
		$columns += $status;
	}

	return $columns;
}

/**
 * Filters the article meta article status.
 *
 * @param mixed $incoming The incoming value.
 * @param mixed $item The item value.
 * @return mixed The filtered article meta article status.
 */
function filter_article_meta_article_status( $incoming, $item ) {
	$article_status = get_the_terms( $item->ID, EDW_ARTICLE_STATUS_TAX );

	if ( $article_status && ! is_wp_error( $article_status ) ) {
		return $article_status[0]->name;
	}

	return $incoming;
}

/**
 * Gets an array of article status taxonomy terms, indexed by term ID
 *
 * @return array<int, string> Indexed article status terms
 */
function get_indexed_article_statuses() {
	$article_statuses = get_terms(
		array(
			'taxonomy'   => EDW_ARTICLE_STATUS_TAX,
			'hide_empty' => false,
		)
	);
	if ( ! $article_statuses || is_wp_error( $article_statuses ) ) {
		return array();
	}

	$actions = array();
	foreach ( $article_statuses as $article_status ) {
		$actions[ $article_status->term_id ] = $article_status->name;
	}

	return $actions;
}

/**
 * Outputs the article status buttons/select box
 * Only does so for an print-issue-edit-capable user
 *
 * @return void
 */
function output_bulk_article_status_editor() {
	if ( ! User\current_user_can_edit_print_issue() ) {
		return;
	}
	$statuses = get_indexed_article_statuses();
	?>
	<div class="alignleft actions bulkactions">
		<h3><label for="bulk-action-selector-top"><?php esc_html_e( 'Article Status', 'eight-day-week-print-workflow' ); ?></label></h3>
		<select id="bulk-action-selector-top">
			<?php if ( $statuses ) : ?>
				<?php foreach ( $statuses as $id => $status ) : ?>
					<option value="<?php echo absint( $id ); ?>"><?php echo esc_html( $status ); ?></option>
				<?php endforeach; ?>
			<?php endif; ?>
		</select>
		<button id="bulk-edit-article-status-submit" class="button button-secondary"><?php esc_html_e( 'Apply to checked', 'eight-day-week-print-workflow' ); ?></button>
		<button id="bulk-edit-article-status-apply-all" class="button button-secondary"><?php esc_html_e( 'Apply to all', 'eight-day-week-print-workflow' ); ?></button>
	</div>
	<?php
}

/**
 * Handles a request to edit articles' status
 *
 * @todo refactor into pattern so that json functions are higher up, and the handler throws exceptions insteads
 * @return void
 */
function bulk_edit_article_statuses_ajax() {

	Core\check_elevated_ajax_referer();

	// phpcs:disable WordPress.Security.NonceVerification.Missing -- Nonce is verified in check_elevated_ajax_referer() above.
	$term_id     = isset( $_POST['status'] ) ? absint( $_POST['status'] ) : false;
	$article_ids = isset( $_POST['checked_articles'] )
		? sanitize_text_field( wp_unslash( $_POST['checked_articles'] ) )
		: '';
	// phpcs:enable

	$article_ids = array_filter( array_map( 'absint', explode( ',', $article_ids ) ) );

	if ( empty( $article_ids ) ) {
		\Eight_Day_Week\Core\send_json_error( array( 'message' => esc_html__( 'Invalid article IDs specified in the request.', 'eight-day-week-print-workflow' ) ) );
	}

	try {
		bulk_edit_article_statuses( $term_id, $article_ids );
	} catch ( \Exception $e ) {
		\Eight_Day_Week\Core\send_json_error( array( 'message' => $e->getMessage() ) );
	}

	\Eight_Day_Week\Core\send_json_success();
}

/**
 * Sets the designated term on all designated articles
 * Note it does *not* append terms, it replaces them
 *
 * @param int   $status_term_id The term ID to add to the articles.
 * @param int[] $article_ids Article IDs to which to add the term.
 *
 * @throws \Exception WP Error message if invalid tax specified.
 * @return void
 */
function bulk_edit_article_statuses( $status_term_id, $article_ids ) {

	$post_types = \Eight_Day_Week\Articles\get_article_post_types();

	foreach ( (array) $article_ids as $article_id ) {
		$article_id = absint( $article_id );
		$article    = $article_id ? get_post( $article_id ) : null;

		// Ensure the post can be used as an article.
		if ( ! $article || ! in_array( $article->post_type, $post_types, true ) ) {
			throw new \Exception( esc_html__( 'One or more invalid article IDs specified in the request.', 'eight-day-week-print-workflow' ) );
		}

		$result = wp_set_object_terms( $article_id, absint( $status_term_id ), EDW_ARTICLE_STATUS_TAX, false );
		if ( is_wp_error( $result ) ) {
			throw new \Exception( esc_html( $result->get_error_message() ) );
		}
	}
}
