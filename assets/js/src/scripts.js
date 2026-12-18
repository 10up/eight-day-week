/**
 * Eight Day Week
 * http://10up.com
 *
 * Copyright (c) 2015 10up, Josh Levinson, Brent Schultz
 * Licensed under the GPLv2+ license.
 */
/* global jQuery, postboxes */
import '../../css/sass/admin.scss';

( function ( window, $ ) {
	'use strict';

	const PPAjax = {
		_data: {
			_ajax_nonce: window.EDW_Vars.nonce,
		},

		_send: wp.ajax.send,
		_post: wp.ajax.post,

		post( action, data, $input, buttonSelector ) {
			//merge the object default data
			$.extend( data, this._data );

			const promise = this._post( action, data );

			this.locker( promise, $input, buttonSelector );

			//assign a new nonce
			this.suhcurity( promise );

			return promise;
		},

		locker( promise, $input, buttonSelector ) {
			PPUtils.lock_input( $input, buttonSelector );
			promise.always( function () {
				PPUtils.release_input( $input, buttonSelector );
			} );
		},

		suhcurity( promise ) {
			const ppa = this;
			promise.always( function ( data ) {
				if (
					typeof data === 'object' &&
					typeof data._ajax_nonce !== 'undefined'
				) {
					ppa.set_nonce( data._ajax_nonce );
				} else {
					PPUtils.flash_error(
						'Whoops! Looks like this page has been sitting for a while. Try refreshing!'
					);
				}
			} );
		},

		set_nonce( newNonce ) {
			this._data._ajax_nonce = newNonce;
		},

		send_get( action, data, $input, buttonSelector ) {
			//merge the object default data
			$.extend( data, this._data );

			const options = {
				type: 'GET',
				data,
			};
			const promise = this._send( action, options );
			this.locker( promise, $input, buttonSelector );

			//assign a new nonce
			this.suhcurity( promise );

			return promise;
		},
	};

	const PPUtils = {
		$error_msg: $( '#pi-section-error' ),

		//this is cached + used externally in other objects
		$metabox_wrap: $( '.meta-box-sortables' ),

		//primarily used for hijacking enter keypress
		$postbox_wrap: $( '#postbox-container-2' ),

		add_progress_indicator( $after ) {
			$after.after( window.EDW_Vars.progress_img );
		},

		remove_progress_indicator() {
			$( '.edw-loading' ).remove();
		},

		handlers() {
			this.$postbox_wrap.on(
				'keypress',
				'input[type="text"]',
				this.submit_to_buttons
			);
		},

		get_inputs( $input, button ) {
			let $button;

			const inputs = {
				button: false,
				input: false,
			};

			if (
				typeof button === 'undefined' &&
				typeof $input !== 'undefined'
			) {
				$button = $input.siblings( '.button' );
			} else if ( ! ( button instanceof $ ) ) {
				$button = button;
			} else {
				$button = $( button );
			}

			if ( typeof $button !== 'undefined' && $button.length ) {
				inputs.button = $button;
			}

			if ( typeof $input !== 'undefined' && $input.length ) {
				inputs.input = $input;
			}

			return inputs;
		},

		lock_input( $input, button ) {
			const inputs = this.get_inputs( $input, button );

			if ( inputs.button ) {
				inputs.button.hide();
			}

			if ( inputs.input ) {
				inputs.input.attr( 'disabled', 'disabled' );
				inputs.input.addClass( 'locked' );
				PPUtils.add_progress_indicator( inputs.input );
			}

			if ( ! inputs.input && inputs.button ) {
				PPUtils.add_progress_indicator( inputs.button );
			}
		},

		release_input( $input, button ) {
			const inputs = this.get_inputs( $input, button );

			if ( inputs.input ) {
				PPUtils.remove_progress_indicator( inputs.input );
				inputs.input.removeAttr( 'disabled' );
				inputs.input.removeClass( 'locked' );
			}

			if ( ! inputs.input && inputs.button ) {
				PPUtils.remove_progress_indicator( inputs.button );
			}

			if ( inputs.button ) {
				inputs.button.show();
			}
		},

		/**
		 * Redirect default submit behavior of inputs within this context
		 *
		 * By default, if one presses the enter key
		 * while within an input on the post editor,
		 * the entire page will submit (update).
		 * This is not desired behavior for this plugin.
		 * Instead, this handler stops the keypress
		 * And maps it to a mocked click on an adjacent button,
		 * if one exists in the DOM.
		 *
		 * @param {KeyboardEvent} e The keypress event.
		 * @return {boolean|undefined} False to stop the event after an enter keypress.
		 */
		submit_to_buttons( e ) {
			if ( 13 === e.which ) {
				e.preventDefault();
				const $button = $( this ).siblings( 'button' );
				if ( $button.length ) {
					$button.click();
				}
				return false;
			}
		},

		flash_error( errorMsg ) {
			this.$error_msg.text( errorMsg );
			this.$error_msg.show().delay( 4500 ).fadeOut();
		},
	};
	PPUtils.handlers();

	const SectionManager = {
		//cash
		$section_ids: $( '#pi-section-ids' ),
		$titles: $( '[id^="pi-sections-box"].postbox .hndle span' ),
		$pi_section_name: $( '#pi-section-name' ),
		print_issue_id: $( '#post_ID' ).val(),

		init() {
			const sm = this;
			this.handlers();
			$( document ).ready( function () {
				const call = $.proxy( sm.ready, sm );
				call();
			} );
		},

		ready() {
			//this only needs to be fired once since new section metaboxes are made from existing ones
			this.$titles.attr( 'contenteditable', 'true' );
			this.$titles.attr( 'title', 'Click to edit section name' );

			//sortable hijacks clicks, this "cancels" that
			//so contenteditable works
			PPUtils.$metabox_wrap.sortable( {
				cancel: ':input,button,[contenteditable]',
			} );

			//prevent toggling from being bound to the h3
			//so the contenteditable doesn't trigger toggle
			$( '[id^="pi-sections-box"].postbox .hndle' ).unbind();

			//add titles to data attribute of title span
			this.set_initial_title_data();
		},

		//add event handlers
		handlers() {
			const sm = this;

			$( '#pi-section-add' ).on( 'click', function ( e ) {
				e.preventDefault();
				const call = $.proxy( sm.toggle_section_add_inputs, sm );
				call();
			} );

			$( '#pi-section-add-confirm' ).on( 'click', function ( e ) {
				e.preventDefault();
				const call = $.proxy( sm.add_section, sm );
				call();
			} );

			PPUtils.$metabox_wrap.on(
				'click',
				'.postbox.js .handlediv',
				this.toggle_handler
			);

			PPUtils.$metabox_wrap.on(
				'blur',
				'.postbox .hndle span',
				function () {
					const call = $.proxy(
						sm.check_title_change,
						sm,
						$( this )
					);
					call();
				}
			);

			PPUtils.$metabox_wrap.on(
				'keypress',
				'.postbox .hndle span',
				sm.map_enter_to_blur
			);

			PPUtils.$metabox_wrap.on(
				'click',
				'.pi-section-delete a',
				function ( e ) {
					e.preventDefault();
					const call = $.proxy( sm.delete_section, sm, $( this ) );
					call();
				}
			);
		},

		destroy_sortable() {
			PPUtils.$metabox_wrap.sortable( 'destroy' );
		},

		set_initial_title_data() {
			this.$titles.each( this.set_title_data );
		},

		check_title_change( $el ) {
			const existingTitle = this.get_existing_title( $el );
			const newTitle = this.get_new_title( $el );
			if ( existingTitle !== newTitle ) {
				this.title_changed( $el, newTitle );
			}
		},

		/**
		 * Make an enter keypress in a section name
		 * Behave as though it were a "tab" out (blur/focusout)
		 *
		 * @param {KeyboardEvent} event The keypress event.
		 */
		map_enter_to_blur( event ) {
			if ( 13 === event.which ) {
				event.preventDefault();
				event.stopImmediatePropagation();
				$( this ).blur();
			}
		},

		title_changed( $el, title ) {
			const sm = this;
			// fire off server call
			const postId = $el
				.parents( '.postbox' )
				.find( '.section_id' )
				.val();
			const promise = this.save_section_title( title, postId, $el );

			//lock title while server call is being made
			this.set_title_lock( $el );

			promise.fail( function ( data ) {
				const call = $.proxy( sm.reset_title, sm, $el );
				call();
				PPUtils.flash_error( data.message );
			} );
			promise.done( function () {
				// update data attr
				const call = $.proxy( sm.set_title_data, sm, $el );
				call();
			} );
			promise.always( function () {
				const call = $.proxy( sm.release_title_lock, sm, $el );
				call();
			} );
		},

		release_title_lock( $el ) {
			$el.attr( 'contenteditable', true );
		},

		set_title_lock( $el ) {
			$el.attr( 'contenteditable', false );
		},

		reset_title( $el ) {
			$el.text( $el.data( 'title' ) );
		},

		save_section_title( title, postId, $input, button ) {
			return PPAjax.post(
				'pp-update-section-title',
				{
					title,
					post_id: postId,
				},
				$input,
				button
			);
		},

		get_new_title( $el ) {
			return $el[ 0 ].textContent;
		},

		get_existing_title( $el ) {
			return $el.data( 'title' );
		},

		set_title_data() {
			$( this ).data( 'title', $( this )[ 0 ].textContent );
		},

		delete_section( $el ) {
			if (
				! window.confirm(
					'Are you sure you want to delete this section?'
				)
			) {
				return;
			}
			const $section = $el.parents( '.postbox' );
			const sectionId = $section.find( '.section_id' ).val();
			const sectionIds = this.$section_ids.val().split( ',' );
			const index = sectionIds.indexOf( sectionId );
			if ( index > -1 ) {
				sectionIds.splice( index, 1 );
				this.$section_ids.val( sectionIds.join( ',' ) );
			}
			$section.remove();
		},

		//section creating stuffs
		add_section() {
			const sm = this;
			const name = this.$pi_section_name.val();
			if ( ! name.length ) {
				return this.flash_error( 'Please enter a section name.' );
			}

			const sectionPromise = sm.create_section(
				name,
				this.$pi_section_name
			);

			sectionPromise.fail( function ( data ) {
				PPUtils.flash_error( data.message );
			} );

			sectionPromise.done( function ( data ) {
				const $newSection = sm.$insert_section( name, data.section_id );
				sm.clear_add_input();
				sm.toggle_section_add_inputs();
				sm.save_metabox_order();
				PPUtils.$postbox_wrap.trigger(
					'pp-section-added',
					$newSection,
					data.section_id
				);
			} );
		},

		/**
		 * Save the metabox order to the server
		 * for js-appended metaboxes
		 * Otherwise, they get thrown at the top on update
		 */
		save_metabox_order() {
			if ( typeof postboxes !== 'undefined' ) {
				postboxes.save_order( 'print-issue' );
			}
		},

		create_section( name, $input, button ) {
			const that = this;
			return PPAjax.post(
				'pp-create-section',
				{
					name,
					print_issue_id: that.print_issue_id,
				},
				$input,
				button
			);
		},

		$insert_section( name, id ) {
			const newSection = $( '[id^="pi-sections-template"].postbox' )
				.first()
				.clone();
			newSection.attr( 'id', 'pi-sections-box-' + id );
			if ( newSection.find( '.hndle > span' ).length > 0 ) {
				newSection
					.find( '.hndle > span' )
					.text( name )
					.attr( 'contenteditable', 'true' );
			} else {
				newSection.find( '.hndle' ).text( name );
			}
			newSection.addClass( 'js' );
			newSection.removeClass( 'hide-if-js' );
			newSection.find( '.section_id' ).val( id );

			//set article ids hidden input name
			newSection
				.find( '.pi-article-ids' )
				.attr( 'name', 'pi-article-ids[' + id + ']' );

			$( '#normal-sortables' ).append( newSection );
			this.append_section_id( id );
			return newSection;
		},

		append_section_id( id ) {
			let current = this.$section_ids.val();
			if ( current.length ) {
				current += ',';
			}
			current += id;
			this.$section_ids.val( current );
		},
		//end section creating stuffs

		//visual stuffs

		/**
		 * Handle toggles on js-appended metaboxes
		 */
		toggle_handler() {
			if ( typeof postboxes !== 'undefined' ) {
				const p = $( this ).parent( '.postbox' ),
					id = p.attr( 'id' );

				p.toggleClass( 'closed' );

				postboxes.save_state( 'print-issue' );

				if ( id ) {
					if (
						! p.hasClass( 'closed' ) &&
						$.isFunction( postboxes.pbshow )
					) {
						postboxes.pbshow( id );
					} else if (
						p.hasClass( 'closed' ) &&
						$.isFunction( postboxes.pbhide )
					) {
						postboxes.pbhide( id );
					}
				}

				$( document ).trigger( 'postbox-toggled', p );
			}
		},

		toggle_section_add_inputs() {
			this.toggle_add_info();
			this.toggle_add_section();
		},

		toggle_add_info() {
			$( '#pi-section-add-info' ).toggle();
		},

		toggle_add_section() {
			$( '#pi-section-add' ).toggle();
		},

		clear_add_input() {
			$( '#pi-section-name' ).val( '' );
		},
	};

	SectionManager.init();

	const ArticleManager = {
		sortable_container: '#postbox-container-2',
		$bulk_article_status_select: $( '#bulk-action-selector-top' ),
		article_search_cache: {},

		init() {
			const am = this;
			this.handlers();
			$( document ).ready( function () {
				const call = $.proxy( am.ready, am );
				call();
			} );
		},

		handlers() {
			const am = this;
			PPUtils.$metabox_wrap.on(
				'click',
				'.pi-article-add',
				function ( e ) {
					e.preventDefault();
					const call = $.proxy(
						am.toggle_article_add_inputs,
						am,
						$( this )
					);
					call();
				}
			);
			PPUtils.$metabox_wrap.on(
				'click',
				'.pi-article-search',
				function ( e ) {
					e.preventDefault();
					const call = $.proxy(
						am.search_for_articles,
						am,
						$( this )
					);
					call();
				}
			);
			PPUtils.$metabox_wrap.on(
				'click',
				'.pi-article-result-confirm',
				function ( e ) {
					e.preventDefault();
					const call = $.proxy( am.add_article, am, $( this ) );
					call();
				}
			);

			PPUtils.$metabox_wrap.on(
				'click',
				'.pi-article-remove',
				function ( e ) {
					e.preventDefault();
					const call = $.proxy( am.remove_article, am, $( this ) );
					call();
				}
			);

			$( '#bulk-edit-article-status-submit' ).click( function ( e ) {
				e.preventDefault();
				const call = $.proxy(
					am.edit_checked_article_status,
					am,
					$( this )
				);
				call();
			} );
			$( '#bulk-edit-article-status-apply-all' ).click( function ( e ) {
				e.preventDefault();
				const call = $.proxy(
					am.edit_all_article_status,
					am,
					$( this )
				);
				call();
			} );

			PPUtils.$postbox_wrap.on(
				'pp-section-added',
				function ( e, $newSection ) {
					const call = $.proxy(
						am.refresh_autocomplete,
						am,
						$newSection
					);
					call();
				}
			);
		},

		ready() {
			this.init_sortable();
			this.init_autocomplete();
		},

		init_autocomplete() {
			const am = this;
			$( '.pi-article-title' ).autocomplete( {
				source( request, response ) {
					const term = request.term;
					if ( term in am.article_search_cache ) {
						response( am.article_search_cache[ term ] );
						return;
					}
					const articlesPromise = am.get_articles( term );
					articlesPromise.done( function ( data ) {
						const articles = $.makeArray( data.articles );
						am.article_search_cache[ term ] = articles;
						response( articles );
					} );
					articlesPromise.fail( function () {
						response( [] );
					} );
				},
				select( event, ui ) {
					event.preventDefault();
					am.add_article( $( this ), ui.item.value );
					$( this ).autocomplete( 'close' );
					$( this ).val( '' );
				},
			} );
		},

		refresh_autocomplete( $newSection ) {
			$( '[id^="pi-sections-box"].postbox' )
				.not( $newSection )
				.children( '.pi-article-title' )
				.autocomplete( 'destroy' );
			this.init_autocomplete();
		},

		init_sortable() {
			const am = this;
			const $container = $( this.sortable_container );
			if (
				typeof $container.sortable( 'instance' ) === 'undefined' &&
				$container.length
			) {
				$container.sortable( {
					placeholder: 'sortable-placeholder',
					items: '.postbox[id^="pi-sections-box"] tr',
					containment: 'parent',
					cursor: 'move',
					tolerance: 'pointer',
					forcePlaceholderSize: true,
					helper: 'clone',
					opacity: 0.65,
					update( event, ui ) {
						const call = $.proxy(
							am.update_sortable,
							am,
							event,
							ui
						);
						call();
					},
				} );
			} else if ( $container.length ) {
				$container.sortable( 'refresh' );
			}
		},

		update_sortable( event, ui ) {
			const $article = ui.item;
			const $section = $article.parents( '.postbox' );
			const sortedIds = $article
				.siblings( 'tr' )
				.addBack()
				.map( function () {
					return $( this ).data( 'article-id' );
				} )
				.get();
			this.set_article_ids( $section, sortedIds );
		},

		refresh_sortable() {
			const $container = $( this.sortable_container );
			if ( typeof $container.sortable( 'instance' ) !== 'undefined' ) {
				this.destroy_sortable();
			}
			this.init_sortable();
		},

		destroy_sortable() {
			$( this.sortable_container ).sortable( 'destroy' );
		},

		set_article_ids( $section, ids, $input ) {
			const $articleIds = $input || $section.find( '.pi-article-ids' );
			$articleIds.val( ids.join( ',' ) );
		},

		flash_error( $section, errorMsg ) {
			$section.find( '.pi-error-msg' ).text( errorMsg );
			$section.find( '.pi-error-msg' ).show().delay( 4500 ).fadeOut();
		},

		toggle_article_add_inputs( $clickedButton ) {
			const $articleAddInfo = $clickedButton.siblings(
				'.pi-article-add-info'
			);
			$clickedButton.toggle();
			$articleAddInfo.toggle();
		},

		get_articles( title, $input, button ) {
			return PPAjax.send_get(
				'pp-get-articles',
				{
					title,
				},
				$input,
				button
			);
		},

		add_article( $input, articleId ) {
			if ( ! articleId ) {
				return;
			}

			const am = this;
			const $section = $input.parents( '.postbox' );

			if ( this.article_exists_in_section( articleId, '', $section ) ) {
				am.flash_error(
					$section,
					"Whoops! You've already added that article to this section."
				);
				return;
			}

			const articleRow = this.get_article_row( articleId, $input );

			articleRow.done( function ( data ) {
				am.$insert_article( $section, data );
				am.add_article_id( $section, articleId );
			} );
			articleRow.fail( function ( data ) {
				am.flash_error( $section, data.message );
			} );
		},

		$insert_article( $section, articleData ) {
			const $articlesTable = $section.find( '.wp-list-table tbody' );
			const $newArticle = $( articleData.html );

			//insert new article
			$articlesTable.append( $newArticle );

			//kick sortable in the pants
			this.refresh_sortable( $section );
		},

		edit_article_meta( $article, articleInfo ) {
			for ( const index in articleInfo ) {
				const $el = $article.children( 'td.column-' + index );
				if ( ! $el.length ) {
					continue;
				}
				if ( this.is_html( articleInfo[ index ] ) ) {
					$el.html( articleInfo[ index ] );
				} else {
					$el.text( articleInfo[ index ] );
				}
			}
		},

		is_html( string ) {
			const htmlized = $.parseHTML( string );
			let isHtml = false;
			for ( const index in htmlized ) {
				if ( '#text' !== htmlized[ index ].nodeName ) {
					isHtml = true;
					break;
				}
			}
			return isHtml;
		},

		add_article_id( $section, articleId ) {
			const $input = $section.find( '.pi-article-ids' );
			const current = this.get_article_ids( $input, $section ) || [];
			if ( current.indexOf( articleId ) > -1 ) {
				return;
			}
			current.push( parseInt( articleId ) );
			this.set_article_ids( $section, current, $input );
		},

		get_index_of_article_id( articleId, $input, $section ) {
			const current = this.get_article_ids( $input, $section ) || [];
			return current.indexOf( parseInt( articleId ) );
		},

		article_exists_in_section( articleId, $input, $section ) {
			return (
				this.get_index_of_article_id( articleId, $input, $section ) > -1
			);
		},

		remove_article_id( $section, articleId ) {
			const $input = $section.find( '.pi-article-ids' );
			const current = this.get_article_ids( $input );
			if ( ! current ) {
				return;
			}
			const index = current.indexOf( parseInt( articleId ) );
			if ( index > -1 ) {
				current.splice( index, 1 );
				this.set_article_ids( $section, current, $input );
				return true;
			}
			return false;
		},

		/**
		 * Get Article IDs from hidden input within a section
		 * Or, optionally from an explicit input
		 *
		 * @param {jQuery} $input   The input to grab IDs from (empty to find it in the section).
		 * @param {jQuery} $section The containing section (optional).
		 *
		 * @return {number[]|false} Article IDs, or false when there are none.
		 */
		get_article_ids( $input, $section ) {
			if (
				! $input.length &&
				typeof $section !== 'undefined' &&
				$section.length
			) {
				$input = $section.find( '.pi-article-ids' );
			}
			let current = $input.val();
			if ( ! current.length ) {
				return false;
			}
			current = current.split( ',' );
			return current.map( function ( x ) {
				return parseInt( x, 10 );
			} );
		},

		remove_article( $removeLink ) {
			const $section = $removeLink.parents( '.postbox' );
			const $row = $removeLink.parents( 'tr' );
			const articleId = $removeLink.data( 'article-id' );
			$row.remove();
			this.refresh_sortable( $section );
			this.remove_article_id( $section, articleId );
		},

		get_article_row( articleId, $input, buttonSelector ) {
			return PPAjax.send_get(
				'pp-get-article-row',
				{
					article_id: articleId,
				},
				$input,
				buttonSelector
			);
		},

		edit_checked_article_status() {
			const $checked = $( 'input.article-status:checked' );
			this.edit_supplied_article_status( $checked );
		},

		edit_all_article_status() {
			if (
				window.confirm(
					'Are you sure you want to apply this status to all articles in this issue?'
				)
			) {
				//grab all checkboxes except templates
				const $checked = $(
					'tr[data-article-id!="0"] input.article-status'
				);
				this.edit_supplied_article_status( $checked );
			}
		},

		edit_supplied_article_status( $checked ) {
			let ids = $checked
				.map( function () {
					return this.value;
				} )
				.get();

			if ( ! ids.length ) {
				PPUtils.flash_error( 'Check some article boxes first!' );
				return;
			}

			const am = this;
			const statusId = this.$bulk_article_status_select.val();
			const status = this.$bulk_article_status_select
				.children( 'option:selected' )
				.text();
			ids = ids.join( ',' );
			const promise = this.edit_article_status(
				statusId,
				ids,
				this.$bulk_article_status_select
			);

			promise.done( function () {
				am.add_new_article_statuses( status, $checked );
			} );

			promise.fail( function ( data ) {
				PPUtils.flash_error( data.message );
			} );
		},

		edit_article_status( status, checkedIds, $input, $buttonSelector ) {
			return PPAjax.post(
				'pp-bulk-edit-article-statuses',
				{
					status,
					checked_articles: checkedIds,
				},
				$input,
				$buttonSelector
			);
		},

		/**
		 * Add article status text to the list table
		 *
		 * @param {string} status         The status name.
		 * @param {jQuery} $checkedInputs The checked article inputs.
		 */
		add_new_article_statuses( status, $checkedInputs ) {
			const am = this;
			$checkedInputs.each( function () {
				am.edit_article_meta( $( this ).parents( 'tr' ), {
					article_status: status,
				} );
			} );
		},
	};
	ArticleManager.init();

	const PPDOMStuff = {
		init() {
			this.handlers();
		},
		handlers() {
			$( document ).ready( this.rov_view );
		},
		rov_view() {
			if (
				window.EDW_Vars.rov ||
				! window.EDW_Vars.cuc_edit_print_issue
			) {
				ArticleManager.destroy_sortable();
				SectionManager.destroy_sortable();
				$( '#title' ).attr( 'disabled', 'disabled' );
			}
		},
	};
	PPDOMStuff.init();

	const ArticleExportManager = {
		$export_checked_button: $( '#article-export-checked' ),
		$export_all_button: $( '#article-export-all' ),

		init() {
			this.handlers();
		},

		handlers() {
			const aem = this;

			this.$export_checked_button.click( function ( event ) {
				const call = $.proxy(
					aem.handle_article_export_checked,
					aem,
					$( this ),
					event
				);
				call();
			} );

			this.$export_all_button.click( function ( event ) {
				const call = $.proxy(
					aem.handle_article_export_all,
					aem,
					$( this ),
					event
				);
				call();
			} );
		},

		handle_article_export_checked( $button, event ) {
			event.preventDefault();
			const $checked = $( 'input.article-status:checked' );
			this.export_supplied_articles( $checked, $button );
		},

		handle_article_export_all( $button, event ) {
			event.preventDefault();
			const $checked = $(
				'tr[data-article-id!="0"] input.article-status'
			);
			this.export_supplied_articles( $checked, $button );
		},

		update_export_meta( ids, $button ) {
			return PPAjax.post(
				'pp-article-export-update',
				{
					article_ids: ids,
				},
				undefined,
				$button
			);
		},

		$update_export_meta( $checked, articleInfo ) {
			const am = ArticleManager;
			const $articles = $checked.map( function () {
				return $( this ).parents( 'tr' );
			} );
			$articles.each( function ( i, $article ) {
				am.edit_article_meta( $article, articleInfo );
			} );
		},

		export_supplied_articles( $checked, $button ) {
			const aem = this;

			let ids = $checked
				.map( function () {
					return this.value;
				} )
				.get();

			if ( ! ids.length ) {
				PPUtils.flash_error( 'Check some article boxes first!' );
				return;
			}

			ids = ids.join( ',' );

			const updatePromise = this.update_export_meta( ids, $button );
			updatePromise.done( function ( data ) {
				aem.$update_export_meta( $checked, data );
			} );

			const $form = $( '<form />', {
				action: wp.ajax.settings.url,
				method: 'post',
			} );

			$form.append(
				$( '<input />', {
					type: 'hidden',
					name: 'article_ids',
					value: ids,
				} )
			);

			$form.append(
				$( '<input />', {
					type: 'hidden',
					name: 'print_issue_id',
					value: $( '#post_ID' ).val(),
				} )
			);

			$form.append(
				$( '<input />', {
					type: 'hidden',
					name: 'print_issue_title',
					value: $( '#title' ).val(),
				} )
			);

			$form.append(
				$( '<input />', {
					type: 'hidden',
					name: '_ajax_nonce',
					value: window.EDW_Vars.nonce,
				} )
			);

			$form.append(
				$( '<input />', {
					name: 'action',
					type: 'hidden',
					value: 'pp-article-export',
				} )
			);

			$( 'body' ).append( $form );
			$form.submit();
			$form.remove();
		},
	};
	ArticleExportManager.init();
} )( window, jQuery );
