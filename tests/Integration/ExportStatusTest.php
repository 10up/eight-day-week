<?php
/**
 * Tests the export status shown for each article.
 *
 * @package Eight_Day_Week
 */

namespace Eight_Day_Week\Tests\Integration;

use WP_UnitTestCase;

use function Eight_Day_Week\Plugins\Article_Export\get_export_status;

/**
 * Covers the "Exported at/on ... by ..." text.
 */
class ExportStatusTest extends WP_UnitTestCase {

	/**
	 * Creates an article exported by an admin at the given time.
	 *
	 * @param int $timestamp Export time.
	 * @return int Article ID.
	 */
	private function exported_article( int $timestamp ): int {
		$article = self::factory()->post->create();
		$user    = self::factory()->user->create(
			array(
				'role'         => 'administrator',
				'display_name' => 'Pat',
			)
		);
		update_post_meta( $article, 'export_status_timestamp', $timestamp );
		update_post_meta( $article, 'export_status_user_id', $user );

		return $article;
	}

	/**
	 * Every manual UTC offset WordPress offers gives a status instead of an exception.
	 */
	public function test_status_works_for_every_manual_utc_offset(): void {
		$article = $this->exported_article( time() );
		update_option( 'timezone_string', '' );

		// The offsets wp_timezone_choice() lists (wp-includes/functions.php).
		$offsets = array( -12, -11.5, -11, -10.5, -10, -9.5, -9, -8.5, -8, -7.5, -7, -6.5, -6, -5.5, -5, -4.5, -4, -3.5, -3, -2.5, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 5.75, 6, 6.5, 7, 7.5, 8, 8.5, 8.75, 9, 9.5, 10, 10.5, 11, 11.5, 12, 12.75, 13, 13.75, 14 );
		foreach ( $offsets as $offset ) {
			update_option( 'gmt_offset', $offset );

			$this->assertStringStartsWith( 'Exported ', (string) get_export_status( $article ), "UTC offset $offset" );
		}
	}

	/**
	 * Today's export shows the time in the site's offset; an older one shows the date.
	 */
	public function test_status_shows_the_time_for_today_and_the_date_before_that(): void {
		update_option( 'timezone_string', '' );
		update_option( 'gmt_offset', 9.5 );
		$zone  = new \DateTimeZone( '+09:30' );
		$today = time();
		$older = $today - 3 * DAY_IN_SECONDS;

		$this->assertSame(
			'Exported at ' . wp_date( 'g:ia', $today, $zone ) . ' by Pat',
			get_export_status( $this->exported_article( $today ) )
		);
		$this->assertSame(
			'Exported on ' . wp_date( get_option( 'date_format' ), $older, $zone ) . ' by Pat',
			get_export_status( $this->exported_article( $older ) )
		);
	}
}
