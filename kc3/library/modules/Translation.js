(function(){
	"use strict";
	
	window.KC3Translation = {
		/* EXECUTE
		Triggers translations into current page
		-----------------------------------------*/
		execute :function(){
			this.lazyInitDateNames();
			this.applyWords();
			this.applyHTML();
			if (ConfigManager.language === "scn") {
				this.autoLocalizeDOM(document.body);
				this.initObserver();
			}
		},

		/**
		 * Initialize localized global weekday and month names via Date.prototype.toLocaleString
		 */
		lazyInitDateNames :function(lang){
			if(dateFormat && dateFormat.l10n && !dateFormat.l10n.locale) {
				const msPerMin = 60 * 1000, msPerDay = 24 * 60 * msPerMin;
				const timezoneOffsetMs = new Date().getTimezoneOffset() * msPerMin;
				const locale = this.getLocale(lang);
				// The 4th day (1970-1-4 Sun) is chosen as the first Sunday sample
				Array.numbers(3, 9).forEach((day, dow) => {
					let dateObj = new Date((day - 1) * msPerDay + timezoneOffsetMs);
					// Check +/- days either in case of diff by unknown factor
					if(dateObj.getUTCDay() !== dow) dateObj = new Date((day + 1) * msPerDay + timezoneOffsetMs);
					if(dateObj.getUTCDay() !== dow) dateObj = new Date(day * msPerDay + timezoneOffsetMs);
					if(dateObj.getUTCDay() !== dow) {
						// Fail-safe to en names if no expected dow found
						dateFormat.l10n.dayNames[dow] = dateFormat.i18n.dayNames[dow];
						dateFormat.l10n.dayNames[dow + 7] = dateFormat.i18n.dayNames[dow + 7];
						console.warn("No expected day of week found on " + dow, dateObj);
					} else {
						const weekdayShort = dateObj.toLocaleString(locale, {weekday: "short", timeZone: "UTC"}),
							weekdayLong = dateObj.toLocaleString(locale, {weekday: "long", timeZone: "UTC"});
						dateFormat.l10n.dayNames[dow] = weekdayShort || dateFormat.i18n.dayNames[dow];
						dateFormat.l10n.dayNames[dow + 7] = weekdayLong || dateFormat.i18n.dayNames[dow + 7];
					}
				});
				Array.numbers(1, 12).forEach((month, idx) => {
					const dateObj = new Date(3 * msPerDay);
					dateObj.setMonth(month - 1);
					const monthShort = dateObj.toLocaleString(locale, {month: "short", timeZone: "UTC"}),
						monthLong = dateObj.toLocaleString(locale, {month: "long", timeZone: "UTC"});
					dateFormat.l10n.monthNames[idx] = monthShort || dateFormat.i18n.monthNames[idx];
					dateFormat.l10n.monthNames[idx + 12] = monthLong || dateFormat.i18n.monthNames[idx + 12];
				});
				dateFormat.l10n.locale = locale;
			}
		},

		/* APPLY WORDS
		Change words inside visible DOM elements
		-----------------------------------------*/
		applyWords :function(){
			// Interchange element contents with translations
			$(".i18n").each(function(){
				$(this).html( KC3Meta.term( $(this).text() ) );
				// To avoid dupelicatedly applying 
				$(this).removeClass("i18n").addClass("l10n");
			});
			// Update title attribute with translations
			$(".i18n_title").each(function(){
				$(this).attr("title", KC3Meta.term( $(this).attr("title") ) );
				$(this).removeClass("i18n_title").addClass("l10n_title");
			});
			// Update placeholder attribute with translations
			$(".i18n_placeholder").each(function(){
				$(this).attr("placeholder", KC3Meta.term( $(this).attr("placeholder") ) );
				$(this).removeClass("i18n_placeholder").addClass("l10n_placeholder");
			});
		},

		getDefaultFontFamily :function(lang){
			var fontFamily = "";
			switch(lang){
				// Default font family for CJK languages
				case "scn": fontFamily = '"HelveticaNeue-Light","Helvetica Neue Light","Helvetica Neue",Helvetica,"Nimbus Sans L",Arial,"Lucida Grande","Liberation Sans","Microsoft YaHei UI","Microsoft YaHei","Hiragino Sans GB","Wenquanyi Micro Hei","WenQuanYi Zen Hei","ST Heiti",SimHei,"WenQuanYi Zen Hei Sharp",sans-serif'; break;
				case "tcn": fontFamily = '"Helvetica Neue", Helvetica, Arial, "Microsoft JhengHei", "Microsoft JhengHei UI", "Heiti TC", sans-serif'; break;
				case "tcn-yue": fontFamily = '"Microsoft JhengHei", "Helvetica Neue", Helvetica, Arial, "Microsoft JhengHei UI", "Heiti TC", sans-serif'; break;
				case "jp": fontFamily = '"Helvetica Neue", "Tahoma", Helvetica, Arial, "ヒラギノ角ゴ Pro W3", "Hiragino Kaku Gothic Pro", Osaka, "メイリオ", "Meiryo", "Yu Gothic UI Semibold", "ＭＳ Ｐゴシック", "MS PGothic", sans-serif'; break;
				case "kr": fontFamily = '"Helvetica Neue", Helvetica, Arial, "AppleGothic", "Malgun Gothic", "GulimChe", "Dotum", "UnDotum", sans-serif'; break;
				default: break;
			}
			return fontFamily;
		},

		getSubtitleFontFamily :function(config = ConfigManager){
			return config.subtitle_font || this.getDefaultFontFamily(config.subtitle_lang || config.language);
		},

		/* APPLY HTML
		Specialized Language HTML adjustments
		-----------------------------------------*/
		applyHTML :function(){
			// Apply specialized global fonts
			var fontFamily = this.getDefaultFontFamily(ConfigManager.language);
			if(fontFamily){
				$("body").css("font-family", fontFamily);
			}
			// Can be also defined in terms
			var fontFamilyInTerm = KC3Meta.term("BodyFontFamily");
			if(!!fontFamilyInTerm && fontFamilyInTerm !== "BodyFontFamily"){
				fontFamily = fontFamilyInTerm;
			}
			if(fontFamily){ $("body").css("font-family", fontFamily); }
			
			// Apply HTML language code, here needs ISO 639-1 abbr code
			$("html").attr("lang", this.getLocale(ConfigManager.language));
			
			// Apply custom CSS for language specifics in terms, lower priority
			var cssInTerm = KC3Meta.term("LangCustomCSS");
			if(!!cssInTerm && cssInTerm !== "LangCustomCSS" && !$("#langCustomCSS").length){
				var customCSS = document.createElement("style");
				customCSS.id = "langCustomCSS";
				customCSS.type = "text/css";
				customCSS.innerHTML = cssInTerm;
				$("head").append(customCSS);
			}
		},

		/*
		  Recursively changing any non-object value "v" into "{val: v, tag: <tag>}".
		 */
		addTags: function(obj, tag, maxdepth = 2) {
			function track(obj, depth) {
				if (typeof obj === "object" && depth) {
					$.each( obj, function(k,v) {
						// should work for both arrays and objects
						obj[k] = track(v, depth - 1);
					});
				} else {
					return {val: obj, tag: tag};
				}
				return obj;
			}

			console.assert(
				typeof obj === "object",
				"addTags should only be applied on objects");
			return track(obj, maxdepth);
		},

		/** Clear specified attribute key from specified JSON object. */
		unoverrideAttr: function(obj, key) {
			console.assert(
				typeof obj === "object",
				"unoverrideAttr should only be applied on objects");
			$.each(obj, function(k, v) {
				if (typeof v[key] !== "undefined") {
					delete obj[k][key];
				}
			});
			return obj;
		},

		getJSONWithOptions: function(repo, filename, extendEnglish,
									 language, info_force_ship_lang, info_eng_stype,
									 track_source = false) {
			if (filename === "quotes") {
				console.info("Warning: using KC3Translation.getQuotes to get quotes");
				return this.getQuotes(repo);
			}

			// Check if desired to extend English files
			extendEnglish = extendEnglish || false;

			// Japanese special case where ships and items sources are already in JP
			if(
				(["jp", "tcn", "tcn-yue"].indexOf(language) > -1)
				&& (["ships", "items", "useitems", "ship_affix"].indexOf(filename) > -1)
			){
				extendEnglish = false;
			}
			// make ships and items related an option to be always in specified one
			if (!!info_force_ship_lang
				&& (["ships", "items", "useitems", "ship_affix"].indexOf(filename) > -1)){
				extendEnglish = false;
				language = info_force_ship_lang;
			}
			// make "stype.json" an option:
			if (filename === "stype" && info_eng_stype){
				language = "en";
			}

			var translationBase = {}, jsonText, enJSON;
			if(extendEnglish && language!=="en"){
				// Load english file
				try {
					enJSON = JSON.parse($.ajax({
						url : repo+'lang/data/en/' + filename + '.json',
						async: false
					}).responseText);

					if (track_source) {
						this.addTags(enJSON, "en");
					}
					if (filename === "quests") {
						this.unoverrideAttr(enJSON, "memo");
					}
				} catch (e) {
					console.error("Loading translation failed", filename, e);
					let errMsg = $(("<p>Fatal error when loading {0} en TL data: {1}</p>" +
						"<p>Contact developers plz! &gt;_&lt;</p>").format(filename, e));
					if($("#error").length>0){
						$("#error").append(errMsg);
						$("#error").show();
					} else {
						$(document.body).append(errMsg);
					}
					throw e;
				}

				// Make is as the translation base
				translationBase = enJSON;
			}

			// if we can't fetch this file, the English
			// version will be used instead
			var translation;
			try {
				jsonText = $.ajax({
					url : repo+'lang/data/' +language+ '/' + filename + '.json',
					async: false
				}).responseText;
				translation = JSON.parse(jsonText);
				if (track_source) {
					this.addTags(translation, language);
				}
			} catch (e) {
				const debugJsonPos = function(e) {
					if(e.message.includes("at position ")) {
						const posIdx = Number(e.message.match(/at position (\d+)/)[1]);
						console.debug(e.message + " of [" + language + "/" + filename + ".json]: ["
							+ jsonText.substring(posIdx - 1, posIdx + 2) + "] at [" + jsonText.substring(posIdx - 32, posIdx + 32) + "]");
					}
				};
				// As EN can be used, fail-safe for other JSON syntax error
				if (e instanceof SyntaxError && extendEnglish && language !== "en"){
					console.warn("Loading translation failed", filename, language, e);/*RemoveLogging:skip*/
					debugJsonPos(e);
					translation = null;
					// Show error message for Strategy Room
					if($("#error").length>0){
						$("#error").append(
							$("<p>Syntax error on {0} TL data of {1}: {2}</p>".format(filename, language, e.message))
						);
						$("#error").show();
					}
				} else {
					// Unknown error still needs to be handled asap
					console.error("Loading translation failed", filename, language, e);
					debugJsonPos(e);
					let errMsg = $(("<p>Fatal error when loading {0} TL data of {1}: {2}</p>" +
						"<p>Contact developers plz! &gt;_&lt;</p>").format(filename, language, e));
					if($("#error").length>0){
						$("#error").append(errMsg);
						$("#error").show();
					} else {
						$(document.body).append(errMsg);
					}
					throw e;
				}
			}
			return $.extend(true, translationBase, translation);
		},

		// descriptive keys to numeric keys
		_descToId: {
			"Intro" : 1,
			"Library" : 25,
			"Poke(1)" : 2,
			"Poke(2)" : 3,
			"Poke(3)" : 4,
			"Married" : 28,
			"Wedding" : 24,
			"Ranking" : 8,
			"Join" : 13,
			"Equip(1)" : 9,
			"Equip(2)" : 10,
			"Equip(3)" : 26,
			"Supply" : 27,
			"Docking(1)" : 11,
			"Docking(2)" : 12,
			"Construction" : 5,
			"Return" : 7,
			"Sortie" : 14,
			"Battle" : 15,
			"Attack" : 16,
			"Yasen(1)" : 18,
			"Yasen(2)" : 17,
			"MVP" : 23,
			"Damaged(1)" : 19,
			"Damaged(2)" : 20,
			"Damaged(3)" : 21,
			"Sunk" : 22,
			"Idle" : 29,
			"Idle(2)" : 129,
			"Repair" : 6,
			"Yasen(3)" : 917,
			"Yasen(4)" : 918,
			"SpCutin" : 900,
			"SpCCutin(1)" : 901,
			"SpCCutin(2)" : 902,
			"SpCCutin(3)" : 903,
			"SpKCutin(1)" : 990,
			"SpKCutin(2)" : 991,
			"SpKCutin(3)" : 992,
			"SpKCutin(4)" : 993,

			"Friend41(1)": 141, "Friend41(2)": 241,
			"Friend42(1)": 142, "Friend42(2)": 242, "Friend42(3)": 342,
			"Friend43(1)": 143, "Friend43(2)": 243, "Friend43(3)": 343,
			"Friend44(1)": 144, "Friend44(2)": 244, "Friend44(3)": 344,
			"Friend45(1)": 145, "Friend45(2)": 245,
			"Friend46(1)": 146, "Friend46(2)": 246,
			"Friend47(1)": 147, "Friend47(2)": 247,
			"Friend48(1)": 148, "Friend48(2)": 248,
			"Friend49(1)": 149, "Friend49(2)": 249,
			"Friend50(1)": 150, "Friend50(2)": 250, "Friend50(3)": 350,
			"Friend51(1)": 151, "Friend51(2)": 251,
			"Friend53(1)": 153, "Friend53(2)": 253,
			"Friend54(1)": 154, "Friend54(2)": 254,
			"Friend55(1)": 155, "Friend55(2)": 255,
			"Friend56(1)": 156, "Friend56(2)": 256,
			"Friend57(1)": 157, "Friend57(2)": 257,
			"Friend58(1)": 158, "Friend58(2)": 258,
			"Friend59(1)": 159, "Friend59(2)": 259,
			"Friend60(1)": 160, "Friend60(2)": 260,
			"Friend61(1)": 161, "Friend61(2)": 261,
			"Friend62(1)": 162, "Friend62(2)": 262,

			"H0000":30, "H0100":31, "H0200":32, "H0300":33,
			"H0400":34, "H0500":35, "H0600":36, "H0700":37,
			"H0800":38, "H0900":39, "H1000":40, "H1100":41,
			"H1200":42, "H1300":43, "H1400":44, "H1500":45,
			"H1600":46, "H1700":47, "H1800":48, "H1900":49,
			"H2000":50, "H2100":51, "H2200":52, "H2300":53
		},
		// see initialization code below.
		_idToDesc: undefined,

		// descriptive voice key to numeric one
		voiceDescToNum: function(k) {
			return this._descToId[k];
		},

		// numeric voice key to descriptive one
		voiceNumToDesc: function(k) {
			if(!this._idToDesc) {
				this._idToDesc = Object.swapMapKeyValue(this._descToId);
			}
			return this._idToDesc[k] || "";
		},

		// get available ship voice numbers by checking
		// voice flag of a ship.
		// the result is sorted.
		getShipVoiceNums: function(masterId, includeHourlies = true, includeRepair = true, includeFriend = false) {
			var sortedVoiceNums = [
				1,25,2,3,4,28,24,8,13,9,10,26,27,11,
				12,5,7,14,15,16,18,17,23,19,20,21,22,
			];
			var hourlyNums = [
				30,31,32,33,34,35,36,37,38,39,40,41,
				42,43,44,45,46,47,48,49,50,51,52,53
			];

			// add idle voice key
			if (KC3Meta.shipHasIdleVoice(masterId))
				sortedVoiceNums.push(29);
			// add another special idle voice key, when morale >= 50 (sparkle cond)
			if (KC3Meta.shipHasSpIdleVoice(masterId))
				sortedVoiceNums.push(129);

			// add repair key
			if (includeRepair && KC3Meta.specialRepairVoiceShips.indexOf(masterId) > -1)
				sortedVoiceNums.push(6);

			// add special cut-in (Nelson Touch, Nagato/Mutsu/Colorado/Kongou/Yamato/Richelieu/Elizabeth Cutin) key
			// when Kongou cutin, 900 by default for flagship, random 990~993 based on combined ship
			if (KC3Meta.specialCutinIds.indexOf(masterId) > -1)
				sortedVoiceNums.push(900);
			// Kongou cutins voices extended since 2026-04-23, see #CutinKongoAttack.prototype._getVoiceId
			if (KC3Meta.kongouCutinShips.indexOf(masterId) > -1) {
				sortedVoiceNums.push(990, 991, 992);
				if (masterId === 694) sortedVoiceNums.push(993);
			}
			// add special cut-in voice keys for Nagato class combination
			// when Nagato cutin, 902 for combined with Kai Ni, 901 for base remodel and Kai, 903 for Nelson
			if (KC3Meta.nagatoCutinShips.indexOf(masterId) > -1)
				sortedVoiceNums.push(901, 902, 903);
			// when Mutsu cutin,  902 for combined with Kai Ni, 901 for base remodel and Kai, no 903
			if (KC3Meta.mutsuCutinShips.indexOf(masterId) > -1)
				sortedVoiceNums.push(901, 902);
			// when Submarine Tender cutin, 901 for her damaged state
			if (KC3Meta.subFleetCutinShips.indexOf(masterId) > -1)
				sortedVoiceNums.push(901);
			// when Yamato cutin, 901 for not combined with Musashi, but Musashi has no 901 line
			if (KC3Meta.yamatoCutinShips.indexOf(masterId) > -1)
				sortedVoiceNums.push(901);

			if (includeHourlies && KC3Meta.shipHasHourlyVoices(masterId))
				sortedVoiceNums = sortedVoiceNums.concat(hourlyNums);

			// add special keys (Graf Zeppelin)
			if (KC3Meta.specialShipVoices[masterId]){
				sortedVoiceNums = sortedVoiceNums.concat(Object.keys(KC3Meta.specialShipVoices[masterId]));
			}

			// add known friend support keys (last 2 digits seem be event world id)
			if (includeFriend){
				sortedVoiceNums.push(
					...Object.keys(this._descToId).filter(k => k.startsWith("Friend")).map(k => this.voiceDescToNum(k))
				);
			}

			return sortedVoiceNums;
		},

		// insert quote id as key if descriptive key is used.
		transformQuotes: function(quotes, language, checkKey = false, removeSeasonals = false) {
			var self = this;
			function isIntStr(s) {
				return parseInt(s,10).toString() === s;
			}

			$.each( quotes, function(k, v) {
				if (! isIntStr(k) )
					return;
				// transforming "v" object

				// get an immutable list of keys for further operation
				var subKeys = Object.keys(v);
				$.each(subKeys, function(i, subKey) {
					var subId = self.voiceDescToNum(subKey);
					var isSeasonalKey = subKey.indexOf("@") > -1;
					if (subId) {
						// force overwriting regardless of original content
						// empty content not replaced
						if (v[subKey]) {
							v[subId] = v[subKey];

							// temporary hack for scn quotes
							// as we don't use special key for seasonal lines
							// and en will always has priority on that.
							/*
							if (["scn", "kr"].indexOf(language) > -1) {
								if (subId === 2) {
									v[6547] = v[subKey];
								}
								if (subId === 3) {
									v[1471] = v[subKey];
								}
							}
							*/
						}
					} else {
						if (isSeasonalKey) {
							if (!!removeSeasonals) {
								delete v[subKey];
							}
						} else if (!!checkKey && !isIntStr(subKey) ) {
							// neither a descriptive key nor a normal number
							console.debug(`Not transformed subtitle key "${subKey}" for ship ${k}`);
						}
					}
				});
				
			});
			return quotes;
		},

		getQuotes: function(repo, track = false, language = ConfigManager.language,
			checkKey = false, extendEnglish = true) {

			const deepMergePartially = function(...objs) {
				const merged = {};
				const merge = obj => {
					for(const prop in obj) {
						if(obj.hasOwnProperty(prop)) {
							if($.type(obj[prop]) === "object"
								// workaround for PR #2299:
								// prevent recursively merging for objects start with key "0",
								// which are used by timing-split quote lines.
								&& Object.keys(obj[prop])[0] !== "0") {
								merged[prop] = deepMergePartially(merged[prop], obj[prop]);
							} else {
								merged[prop] = obj[prop];
							}
						}
					}
				};
				objs.forEach(obj => merge(obj));
				return merged;
			};
			var remodelGroups = {};
			if (typeof RemodelDb !== "undefined" && !!RemodelDb._db && !!RemodelDb._db.remodelGroups) {
				remodelGroups = RemodelDb._db.remodelGroups;
			} else {
				console.warn("Translation: failed to load RemodelDb, " +
					"please make sure it's been initialized properly");/*RemoveLogging:skip*/
			}
			const extendQuotesFromRemodelGroups = (langJson, track = false) => {
				$.each(remodelGroups, function(orgShipIdStr, groupInfo) {
					// a group of ship ids that consider as "same ship"
					// sorted by remodels
					var group = groupInfo.group;
					// accumulate quotes
					var curQuotes = {};
					$.each(group, function(i, curShipId) {
						// implicit casting index from num to str
						var quotes = langJson[curShipId] || {};
						if (track) {
							$.each(quotes, function(k, v) {
								quotes[k].tag = curShipId;
							});
						}
						// accumulate to curQuotes
						curQuotes = deepMergePartially(curQuotes, quotes);
						//curQuotes = $.extend(true, {}, curQuotes, quotes);
						// note that curQuotes now refers to a different obj
						// and we haven't done any modification on curQuotes
						// so it's safe to be assigned to a table
						langJson[curShipId] = curQuotes;
					});
				});
			};

			// Use English version quotes as the base by default,
			// assuming all quotes are complete so there
			// is no need to extend the table by considering pre-remodel ship quotes.
			var enJSON = {};
			const isGetEnglish = language === "en";
			if(isGetEnglish || extendEnglish) {
				try {
					enJSON = JSON.parse($.ajax({
						url : repo+'lang/data/en/quotes.json',
						async: false
					}).responseText);
					this.transformQuotes(enJSON, "en", checkKey && isGetEnglish,
						// remove seasonal extending for these languages
						["jp", "scn", "kr"].indexOf(language) > -1);
					if (track) {
						this.addTags(enJSON, "en");
					}
					extendQuotesFromRemodelGroups(enJSON, track && isGetEnglish);
				} catch(e) {
					if (e instanceof SyntaxError){
						console.warn("Loading quotes failed", e);/*RemoveLogging:skip*/
						enJSON = {};
					} else {
						throw e;
					}
				}
			}

			var langJSON;
			if (isGetEnglish) {
				// if it's already English the we are done.
				langJSON = enJSON;
			} else {
				// load language specific quotes.json
				try {
					langJSON = JSON.parse($.ajax({
						url : repo+'lang/data/' +language+ '/quotes.json',
						async: false
					}).responseText);
				} catch (e) {
					if (e instanceof SyntaxError){
						console.warn("Loading quotes failed", language, e);/*RemoveLogging:skip*/
						console.info("Failed to load " + language + " quotes, falling back to en version");
						// Show repeatedly error message for Strategy Room
						if($("#error").length>0 && $("#error").text().indexOf("quotes.json")<0){
							$("#error").append(
								$("<p>Syntax error on {0} quotes.json: {1}</p>".format(language, e.message))
							);
							$("#error").show();
						}
						langJSON = enJSON;
						language = "en";
					} else {
						console.error("Loading quotes failed", language, e);
						throw e;
					}
				}
				// if still non-English JSON pending to be processed
				if(language !== "en") {
					// 1st pass: interpret descriptive keys as keys
					this.transformQuotes(langJSON, language, checkKey);
					if (track) {
						this.addTags(langJSON, language);
					}
					// extend quotes by reusing ship's pre-remodels
					// 2nd pass: extend langJSON by considering pre-models
					extendQuotesFromRemodelGroups(langJSON, track);
					// 3rd pass: extend langJSON using enJSON to fill in any missing parts
					langJSON = deepMergePartially(enJSON, langJSON);
					// jQuery.extend cannot control deep merging exclusions
					//langJSON = $.extend(true, {}, enJSON, langJSON);
				}
			}

			return langJSON;
		},

		/* GET JSON
		Used by KC3Meta.js to load json files
		-----------------------------------------*/
		getJSON :function(repo, filename, extendEnglish){
			return this.getJSONWithOptions(
				repo,
				filename,
				extendEnglish,
				ConfigManager.language,
				ConfigManager.info_force_ship_lang,
				ConfigManager.info_eng_stype);
		},
		
		/**
		 * @return the IANA standard (ISO-639) locale tag according our language code.
		 * @see ConfigManager#detectBrowserLanguage - for all language codes we supported.
		 * @see kc3-translation repo all subfolders in `data`.
		 */
		getLocale :function(languageCode = ConfigManager.language){
			// Since some of our language codes are not standard such as JP, KR, SCN, TCN.
			// All available locale tags see also:
			// https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl#Locale_identification_and_negotiation
			// https://www.iana.org/assignments/language-subtag-registry/language-subtag-registry
			return {
				"jp": "ja",
				"kr": "ko",
				"scn": "zh-Hans-CN", // Mainland Simplified Chinese
				"tcn": "zh-Hant", // might include TW, HK, MO
				"tcn-yue": "zh-Hant-HK", // Cantonese dialect for HK, MO
				"ua": "uk",
				"troll": "en"
			}[languageCode.toLowerCase()] || languageCode;
		},

		/* =========================================================================
		   AUTO SC-CHINESE DOM LOCALIZER & FALLBACK ENGINE
		   Ensures 100% full Simplified Chinese experience across all strategy tabs
		   ========================================================================= */
		_observerInitialized: false,
		_isLocalizing: false,

		initObserver: function() {
			if (this._observerInitialized || typeof MutationObserver === "undefined" || typeof document === "undefined") return;
			this._observerInitialized = true;

			let debounceTimer = null;
			const observer = new MutationObserver((mutations) => {
				if (ConfigManager.language !== "scn" || this._isLocalizing) return;
				clearTimeout(debounceTimer);
				debounceTimer = setTimeout(() => {
					this.autoLocalizeDOM(document.body);
				}, 40);
			});

			if (document.body) {
				observer.observe(document.body, {
					childList: true,
					subtree: true,
					characterData: false
				});
			}
		},

		autoLocalizeDOM: function(rootNode = (typeof document !== "undefined" ? document.body : null)) {
			if (!rootNode || ConfigManager.language !== "scn" || this._isLocalizing) return;
			const hasDict = (key) => Object.prototype.hasOwnProperty.call(this.scnDictionary, key);
			this._isLocalizing = true;
			try {
				// 1. Traverse all visible text nodes using TreeWalker
				const walker = document.createTreeWalker(
					rootNode,
					NodeFilter.SHOW_TEXT,
					{
						acceptNode: function(node) {
							if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
							const parent = node.parentElement;
							if (!parent) return NodeFilter.FILTER_REJECT;
							const tag = parent.tagName.toLowerCase();
							if (tag === "script" || tag === "style" || tag === "code" || tag === "pre") {
								return NodeFilter.FILTER_REJECT;
							}
							return NodeFilter.FILTER_ACCEPT;
						}
					},
					false
				);

				let currentNode;
				while ((currentNode = walker.nextNode())) {
					const raw = currentNode.nodeValue;
					const trimmed = raw.trim();
					if (!trimmed) continue;

					// Exact dictionary match
					if (hasDict(trimmed)) {
						currentNode.nodeValue = raw.replace(trimmed, this.scnDictionary[trimmed]);
						continue;
					}

					// Pattern replacements
					let replaced = trimmed;
					replaced = replaced.replace(/^Vol\.(\d+),\s*Last Update:/i, "第 $1 卷，最后更新：");
					replaced = replaced.replace(/^Vol\.(\d+),\s*missing/i, "第 $1 卷：数据缺失");
					replaced = replaced.replace(/^Expedition\s+(\d+)/i, "远征 $1");
					replaced = replaced.replace(/^World\s+(\d+)-(\d+)/i, "海域 $1-$2");

					if (replaced !== trimmed) {
						currentNode.nodeValue = raw.replace(trimmed, replaced);
					}

					// 自动清除中文后面的括号英文残留 (例如 "提督名称 (Admiral Name)" -> "提督名称")
					if (currentNode.nodeValue && /[\u4e00-\u9fa5]/.test(currentNode.nodeValue)) {
						currentNode.nodeValue = currentNode.nodeValue.replace(/([\u4e00-\u9fa5]+)\s*[\(（][a-zA-Z0-9\s\-_\.]+[\)）]/g, "$1");
					}
				}

				// 2. Form controls & inputs
				$(rootNode).find("input[type=button], input[type=submit], button, option").each((_, el) => {
					const $el = $(el);
					const val = $el.val();
					if (val && typeof val === "string" && hasDict(val.trim())) {
						$el.val(this.scnDictionary[val.trim()]);
					}
					const text = $el.text().trim();
					if (text && hasDict(text)) {
						$el.text(this.scnDictionary[text]);
					}
					// 清除表单元素中的括号英文
					const curText = $el.text();
					if (curText && /[\u4e00-\u9fa5]/.test(curText) && /[\(（][a-zA-Z\s\-_]+[\)）]/.test(curText)) {
						$el.text(curText.replace(/([\u4e00-\u9fa5]+)\s*[\(（][a-zA-Z0-9\s\-_\.]+[\)）]/g, "$1"));
					}
				});

				// 3. Placeholders and Titles
				$(rootNode).find("[placeholder]").each((_, el) => {
					const ph = $(el).attr("placeholder");
					if (ph && hasDict(ph.trim())) {
						$(el).attr("placeholder", this.scnDictionary[ph.trim()]);
					}
				});

				$(rootNode).find("[title]").each((_, el) => {
					const ti = $(el).attr("title");
					if (ti && hasDict(ti.trim())) {
						$(el).attr("title", this.scnDictionary[ti.trim()]);
					}
				});
			} finally {
				this._isLocalizing = false;
			}
		},

		scnDictionary: {
			// 通用操作与按钮
			"Add Ship": "添加舰娘",
			"FULL VIEW": "全部属性视图",
			"Confirm": "确认",
			"Export": "导出",
			"Import": "导入",
			"Select a world...": "请选择海域...",
			"Console Logs": "控制台日志",
			"Clear logs": "清空日志",
			"Search": "搜索",
			"Reset": "重置",
			"Apply": "应用",
			"Save": "保存",
			"Cancel": "取消",
			"Close": "关闭",
			"Back": "返回",
			"Refresh": "刷新",
			"Settings": "设置",
			"Calculate": "计算",
			"Preset": "预设",
			"All": "全部",
			"Recommended": "推荐",
			"Buckets": "高速修复桶",
			"None": "无 / 清空",
			"Balanced": "自动均衡",
			"Acknowledge": "知道了",
			"Proceed": "继续执行",
			"Proceed (Bulk mode)": "继续执行 (批量极速模式)",
			"Crop": "裁剪",
			"Add letter": "添加字母",
			"Clear All": "全部清空",
			"ToggleFriend": "切换友军",
			"NextRemodel": "下一阶段改修",
			"Reload": "重新载入",
			"Filter": "筛选",

			// 签名生成与 TsunKit 相关
			"KanColle Badge Generator": "舰队 Collection 签名档生成器",
			"Introduction": "功能说明",
			"Data to include": "导出的数据项",
			"Admiral Name": "提督名称",
			"Admiral Level": "提督等级",
			"Server": "所属服务器",
			"Current Fleet": "当前舰队配置",
			"Kai Ni Ships": "改二舰娘",
			"Ship Collection": "舰娘收集进度",
			"Office Furniture": "提督室家具",
			"Data source": "数据来源",
			"From Current Ship List": "从当前在役舰娘列表",
			"From In-Game Picture Book": "从游戏内图鉴记录",
			"Language": "语言选择",
			"English": "英文",
			"日本語": "日文",
			"简体中文": "简体中文",
			"繁體中文": "繁体中文",
			"[dynamically generated]": "[动态生成]",
			"Status:": "数据状态：",
			"Data missing": "暂无图鉴数据",
			"missing": "缺失",

			// 活动与战斗
			"Event Statistics": "活动出击统计",
			"In Memory of:": "沉没舰娘纪念碑:",
			"REPLAY FEATURE": "战斗回放功能",
			"REPLAY WEBSITE": "战斗回放网站",
			"REPLAY": "战斗回放",
			"Left click on a": "左键点击",
			"EXP Gained on Sortie only shows the default one": "出击获得的经验值只显示基础值？",
			"Some of my sorties are not counted?": "为什么部分出击记录未被统计？",
			"Why is some data missing on older events?": "为什么早期活动的记录存在缺失？",
			"Investigation for Fit Bonus & Overweight Penalty of Guns": "主炮适重加成与超重惩罚测试验证",

			// 远征
			"Expedition Scorer": "远征收益计算器",
			"Expedition Table and Configuration": "远征参考表与参数配置",
			"Resource Priority": "资源优先级",
			"AFK Time": "挂机离开时间",
			"Available Fleets": "可用远征舰队数",
			"Expedition set": "远征组合",
			"Score": "综合得分",
			"Hrs": "小时",
			"Mins": "分钟",
			"What does this page do?": "此页面的功能是什么？",
			"What is this tab for?": "这个标签页有什么作用？",
			"Does this consider resupply costs?": "是否计算补给消耗？",
			"Then what do you use as resupply costs?": "补给消耗的标准是什么？",
			"How can I input my resource priority?": "如何设定资源优先级？",
			"Think carefully about resource priority.": "关于资源优先级的权衡说明",
			"Think carefully about results.": "关于计算结果的阅读建议",
			"What if I want more Buckets?": "如果我需要更多高速修复桶该如何选择？",
			"What is the AFK Time?": "什么是挂机时间？",
			"Select Expeditions": "选择远征项目",
			"What is expedition configuration?": "什么是远征配置？",
			"I can't see any expeditions": "为什么看不到任何远征项目？",

			// 适重炮测试
			"What is this page?": "这个页面是做什么的？",
			"How do I help out?": "我该如何参与测试？",
			"Why is my player ID and username being submitted?": "为什么要提交提督ID和用户名？",
			"This is so that we can filter out data tampering.": "这是为了过滤虚假篡改数据。",
			"What other data is being submitted?": "还会提交哪些其他数据？",
			"Current battle conditions.": "出击战斗时的各项实时条件。",
			"What about improved gear?": "改修过的装备如何处理？",
			"If possible, please use base equipment for testing.": "若条件允许，请尽量使用未改修的基础装备参与测试。",

			// 战斗判定与航速
			"Both": "双击CI",
			"Prop.": "按比例击坠",
			"Fixed": "固定击坠",
			"Fail": "发动失败",
			"Fast": "高速",
			"Slow": "低速",
			"Fast+": "高速+",
			"Fastest": "最速",

			// 星期
			"SUN": "周日",
			"MON": "周一",
			"TUE": "周二",
			"WED": "周三",
			"THU": "周四",
			"FRI": "周五",
			"SAT": "周六",

			// 常见说明与帮助
			"Basic Usages:": "基本使用方法：",
			"Achievements": "成就徽章",
			"What does \"Health Metric\" mean?": "“健康指数”是什么意思？",
			"Learn more": "了解更多",
			"Export sortie history to CSV": "导出出击历史为 CSV",
			"Why are some images not able to be deleted from imgur.com?": "为什么部分图片无法从 imgur 删除？",
			"HTML5 CG viewer supports:": "HTML5 立绘查看器支持：",
			"Where are the stock equipment, and default evasion, LoS, ASW?": "初始装备与初始回避、索敌、对潜数据去哪了？",
			"Why the names of types are in Japanese? What do those numbers mean?": "为什么装备类型名称是日文？那些数字是什么意思？",
			"Why can not find stats of interception and anti-bomber from Interceptor Fighter?": "局地战斗机的对爆与迎击属性为什么找不到？",
			"What do those unfamiliar icons mean?": "那些不常见的图标代表什么？",
			"Will you add list of ship types that can equip each item?": "会增加每个装备可搭载的舰种列表吗？",
			"Some rarity stars are wrong?": "为什么部分稀有度星级与游戏中不同？",
			"Range Scoping? I don't get it..": "时间跨度范围？如何理解此选项..",
			"Current Goal": "当前目标",
			"Goal Template": "目标模板",
			"Other Ships": "其他舰娘",
			"heartlocked": "已锁船",
			"Current Goals": "当前练级目标",
			"What do these sections do?": "各功能区域说明",
			"Why does my backup/import take forever, or throws an 'Out of Memory' error?": "为什么备份/导入极其缓慢或提示内存不足？"
		}
		
	};

})();
