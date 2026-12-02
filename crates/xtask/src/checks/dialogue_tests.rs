use super::*;

const VOICE: &str = r#"{"pitchHz": 100, "spreadHz": 0, "muffleHz": 1500, "volume": 0.3, "syllableS": 0.1}"#;

fn cast_text() -> String {
    format!(r#"{{"speakers": {{"mate": {{"name": "Mate", "voice": "low"}}}}, "voices": {{"low": {VOICE}}}}}"#)
}

fn checked_with(cast: &str, scene: &str) -> Vec<String> {
    let files = vec![
        (CAST.to_owned(), cast.to_owned()),
        ("content/story/one.json".to_owned(), format!(r#"{{"scenes": {{"deck": {scene}}}}}"#)),
    ];
    check(&files).into_iter().map(|found| found.message).collect()
}

fn checked(scene: &str) -> Vec<String> {
    checked_with(&cast_text(), scene)
}

#[test]
fn short_plain_lines_pass() {
    let scene = r#"[{"who": "mate", "say": "Hold fast.", "emote": "fear"},
        {"who": "mate", "say": "Ships!", "kind": "bark", "emote": "alert"}]"#;
    assert_eq!(checked(scene), Vec::<String>::new());
}

#[test]
fn the_story_as_it_stands_passes() {
    let root = concat!(env!("CARGO_MANIFEST_DIR"), "/../../");
    let story = [
        "content/story/cast.json",
        "content/story/prologue.json",
        "content/story/houses.json",
        "content/story/underDowns.json",
        QUESTS,
        MISSIONS,
    ];
    let files: Vec<(String, String)> = story
        .iter()
        .map(|path| ((*path).to_owned(), std::fs::read_to_string(format!("{root}{path}")).expect(path)))
        .collect();
    assert_eq!(check(&files).into_iter().map(|found| found.message).collect::<Vec<_>>(), Vec::<String>::new());
}

#[test]
fn a_quests_offer_names_a_scene_for_its_story_and_its_card_keeps_the_marks_out_and_its_quote_to_a_line() {
    let long = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen";
    let quests = format!(
        "{{\"quests\": [{{\"begin\": \"deck\", \"offer\": {{\"story\": \"nowhere\", \"kind\": \"A road...\", \
         \"words\": \"Go.\", \"quote\": \"{long}\"}}, \"tasks\": []}}]}}"
    );
    let story = r#"{"scenes": {"deck": [{"who": "mate", "say": "Ready."}]}}"#;
    let files = vec![
        (CAST.to_owned(), cast_text()),
        ("content/story/one.json".to_owned(), story.to_owned()),
        (QUESTS.to_owned(), quests),
    ];
    let mut found: Vec<String> = check(&files).into_iter().map(|found| found.message).collect();
    found.sort();
    assert_eq!(
        found,
        [
            "\"A road...\" shows an ellipsis (...)".to_owned(),
            format!("\"{long}\" is over 14 words"),
            "\"story\" names the scene \"nowhere\", which no story holds".to_owned(),
        ]
    );
}

#[test]
fn a_quest_naming_a_scene_no_story_holds_a_speaker_not_in_the_cast_or_a_dash_on_the_screen_is_refused() {
    let quests = "{\"quests\": [{\"begin\": \"deck\", \"tasks\": [{\"task\": \"Hold \u{2014} fast\", \"goals\": \
                  [{\"kind\": \"talk\", \"scene\": \"nowhere\", \"who\": \"stranger\"}]}]}]}";
    let story = r#"{"scenes": {"deck": [{"who": "mate", "say": "Ready."}]}}"#;
    let files = vec![
        (CAST.to_owned(), cast_text()),
        ("content/story/one.json".to_owned(), story.to_owned()),
        (QUESTS.to_owned(), quests.to_owned()),
    ];
    let mut found: Vec<String> = check(&files).into_iter().map(|found| found.message).collect();
    found.sort();
    assert_eq!(
        found,
        [
            "\"Hold \u{2014} fast\" shows an em dash (\u{2014})",
            "\"scene\" names the scene \"nowhere\", which no story holds",
            "\"who\" names \"stranger\", who is not in the cast",
        ]
    );
}

#[test]
fn one_speaker_saying_more_than_two_lines_across_a_quests_seam_is_refused() {
    let cast = format!(
        r#"{{"speakers": {{"mate": {{"name": "Mate", "voice": "low"}}, "bosun": {{"name": "Bosun", "voice": "low"}}}},
        "voices": {{"low": {VOICE}}}}}"#
    );
    let story = r#"{"scenes": {"one": [{"who": "mate", "say": "Go."}], "hand": [{"who": "bosun", "say": "Aye."}],
        "two": [{"who": "mate", "say": "Up."}, {"who": "mate", "say": "Now."}],
        "three": [{"who": "mate", "say": "Up."}, {"who": "mate", "say": "Now."}, {"who": "mate", "say": "Go."}]}}"#;
    let quests = r#"{"quests": [{"id": "deck", "begin": "two", "tasks": [{"start": "one", "end": "two"},
        {"start": "hand", "end": "two"}, {"start": "one"}]}, {"id": "hold", "begin": "one", "tasks": [{"start": "one", "end": "three"}, {"start": "hand"}]}]}"#;
    let files = vec![
        (CAST.to_owned(), cast),
        ("content/story/one.json".to_owned(), story.to_owned()),
        (QUESTS.to_owned(), quests.to_owned()),
    ];
    let found: Vec<String> = check(&files).into_iter().map(|found| found.message).collect();
    assert_eq!(
        found,
        [
            "scene \"three\", line 3: \"mate\" says more than 2 lines in a row",
            "quest \"deck\": \"mate\" says 3 lines in a row across \"two\" and \"one\"",
            "quest \"deck\": \"mate\" says 3 lines in a row across \"two\" and \"one\"",
        ],
        "the begin's seam and the third task's; another speaker's start, two lines across a seam, and a run told \
         within its own scene are not told again",
    );
}

#[test]
fn dashes_and_ellipses_are_refused() {
    let dashes = ["Wait \u{2014} there.", "Wait \u{2013} there.", "Wait \u{2012} there.", "Wait \u{2015} there."];
    let more = ["Wait \u{2E3A} there.", "Wait \u{FE58} there.", "Wait - listen.", "Wait -- there."];
    for said in dashes.into_iter().chain(more).chain(["Wait\u{2026}", "Wait..."]) {
        let found = checked(&format!(r#"[{{"who": "mate", "say": "{said}"}}]"#));
        assert_eq!(found.len(), 1, "{said}: {found:?}");
        assert!(found.iter().all(|message| message.contains("a pause is a full stop")));
    }
}

#[test]
fn long_lines_and_long_barks_are_refused() {
    let long = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen";
    assert_eq!(checked(&format!(r#"[{{"who": "mate", "say": "{long}"}}]"#)).len(), 1);
    let bark = r#"[{"who": "mate", "say": "Ships off the port bow!", "kind": "bark"}]"#;
    assert!(checked(bark)[0].contains("a bark holds 4"));
}

#[test]
fn a_speaker_not_in_the_cast_or_a_story_without_a_cast_is_refused() {
    assert_eq!(checked(r#"[{"who": "stranger", "say": "Hello."}]"#).len(), 1, "not in the cast");
    let alone = vec![("content/story/one.json".to_owned(), r#"{"scenes": {}}"#.to_owned())];
    assert_eq!(check(&alone).len(), 1, "a story without its cast");
}

#[test]
fn a_cast_the_speech_system_would_refuse_is_refused() {
    let line = r#"[{"who": "mate", "say": "Aye."}]"#;
    let with_speaker =
        |speaker: &str| format!(r#"{{"speakers": {{"mate": {speaker}}}, "voices": {{"low": {VOICE}}}}}"#);
    let unvoiced = checked_with(&with_speaker(r#"{"name": "Mate", "voice": "high"}"#), line);
    assert!(unvoiced.iter().any(|message| message.contains("\"high\" is not in the cast's voices")), "{unvoiced:?}");
    assert!(unvoiced.iter().any(|message| message.contains("not a speaker in the cast with a voice")));
    let nameless = checked_with(&with_speaker(r#"{"voice": "low"}"#), line);
    assert_eq!(nameless, vec!["speaker \"mate\" has no name".to_owned()]);
    let quick = VOICE.replace("0.1}", "0.03}");
    let rushed = checked_with(&cast_text().replace(VOICE, &quick), line);
    assert_eq!(rushed.len(), 1, "{rushed:?}");
    assert!(rushed[0].contains("syllableS under 0.04"));
    for (number, value) in [("pitchHz", "0"), ("volume", "-1"), ("muffleHz", "\"loud\""), ("spreadHz", "-2")] {
        let broken = VOICE.replace(&format!(r#""{number}": "#), &format!(r#""{number}": {value}, "was": "#));
        let found = checked_with(&cast_text().replace(VOICE, &broken), line);
        assert_eq!(found, vec![format!("voice \"low\" has no usable {number}")], "{number} {value}");
    }
    assert_eq!(checked_with(r#"{"speakers": {}}"#, "[]"), vec!["the cast's voices are not an object".to_owned()]);
}

#[test]
fn a_key_that_would_set_a_prototype_is_refused_as_a_speaker_a_voice_or_a_scene() {
    let line = r#"[{"who": "mate", "say": "Aye."}]"#;
    let speaker =
        format!(r#"{{"speakers": {{"__proto__": {{"name": "Mate", "voice": "low"}}}}, "voices": {{"low": {VOICE}}}}}"#);
    let found = checked_with(&speaker, r#"[{"who": "__proto__", "say": "Aye."}]"#);
    assert!(found.iter().any(|message| message.contains("speakers cannot hold the key")), "{found:?}");
    let voice = format!(
        r#"{{"speakers": {{"mate": {{"name": "Mate", "voice": "__proto__"}}}}, "voices": {{"__proto__": {VOICE}}}}}"#
    );
    let found = checked_with(&voice, line);
    assert!(found.iter().any(|message| message.contains("voices cannot hold the key")), "{found:?}");
    assert!(found.iter().any(|message| message.contains("not a speaker in the cast with a voice")), "{found:?}");
    let files = vec![
        (CAST.to_owned(), cast_text()),
        ("content/story/one.json".to_owned(), format!(r#"{{"scenes": {{"__proto__": {line}}}}}"#)),
    ];
    let found: Vec<String> = check(&files).into_iter().map(|found| found.message).collect();
    assert_eq!(found, vec!["the scenes cannot hold the key \"__proto__\"".to_owned()]);
}

#[test]
fn long_turns_and_long_scenes_are_refused() {
    let three = r#"[{"who": "mate", "say": "One."}, {"who": "mate", "say": "Two."}, {"who": "mate", "say": "Three."}]"#;
    assert_eq!(checked(three).len(), 1);
    let nine: Vec<String> =
        (0..9).map(|turn| format!(r#"{{"who": "{}", "say": "Aye."}}"#, ["mate", "x"][turn % 2])).collect();
    let found = checked(&format!("[{}]", nine.join(",")));
    assert!(found.iter().any(|message| message.contains("holds 9 lines")), "{found:?}");
}

#[test]
fn a_line_with_no_words_and_a_file_with_no_scenes_are_refused() {
    assert_eq!(checked(r#"[{"who": "mate"}]"#).len(), 1);
    assert_eq!(checked(r#"[{"who": "mate", "say": ""}]"#).len(), 1, "empty words");
    assert_eq!(checked(r#"[{"who": "mate", "say": "   "}]"#).len(), 1, "only spaces");
    assert_eq!(checked("[{\"who\": \"mate\", \"say\": \"\u{feff}\"}]").len(), 1, "a byte-order mark");
    let bare = vec![(CAST.to_owned(), cast_text()), ("content/story/two.json".to_owned(), "{}".to_owned())];
    assert_eq!(check(&bare).len(), 1);
    let broken = vec![(CAST.to_owned(), cast_text()), ("content/story/two.json".to_owned(), "{".to_owned())];
    assert_eq!(check(&broken).len(), 1);
}

#[test]
fn a_scene_not_a_list_a_line_not_an_object_and_an_unknown_kind_or_emote_are_refused() {
    assert_eq!(checked(r#"{"who": "mate", "say": "Aye."}"#), vec!["scene \"deck\" is not a list of lines"]);
    assert_eq!(checked(r#"["Aye."]"#), vec!["scene \"deck\", line 1 is not an object"]);
    let shout = checked(r#"[{"who": "mate", "say": "Aye.", "kind": "shout"}]"#);
    assert_eq!(shout, vec!["scene \"deck\", line 1: kind \"shout\" is not \"bark\""]);
    let glee = checked(r#"[{"who": "mate", "say": "Aye.", "emote": "glee"}]"#);
    assert_eq!(glee.len(), 1);
    assert!(glee[0].contains("emote \"glee\" is not one of alert"), "{glee:?}");
}

/// The check's copy of what the speech system knows stays the speech system's own.
#[test]
fn the_emotes_and_the_shortest_syllable_are_the_speech_systems() {
    let cast = include_str!("../../../../client/src/speech/cast.ts");
    let kinds = cast.split("EMOTE_KINDS = [").nth(1).and_then(|rest| rest.split(']').next()).expect("EMOTE_KINDS");
    let listed: Vec<&str> = kinds.split(',').map(|kind| kind.trim().trim_matches('\'')).collect();
    assert_eq!(listed, EMOTES);
    assert!(cast.contains(&format!("SHORTEST_SYLLABLE_S = {SHORTEST_SYLLABLE_S};")));
}

/// A story file of the scenes a talk needs, with `more` (its talks and reels) beside them.
fn story_with(more: &str) -> Vec<String> {
    let scenes = r#""scenes": {"ask": [{"who": "mate", "say": "Well?"}], "why": [{"who": "mate", "say": "Because."}],
        "bye": [{"who": "mate", "say": "Go well."}]}"#;
    let files =
        vec![(CAST.to_owned(), cast_text()), ("content/story/one.json".to_owned(), format!("{{{scenes}, {more}}}"))];
    check(&files).into_iter().map(|found| found.message).collect()
}

const REPLIES: &str = r#"[{"kind": "details", "say": "Tell me more.", "scene": "why"},
    {"kind": "carry", "say": "Let us go.", "scene": "bye", "ends": true}]"#;

#[test]
fn a_talk_with_replies_and_a_reel_before_it_passes() {
    let reel = r#""reels": {"world": {"who": "mate", "plates": [{"picture": "chart", "seed": 3, "seconds": 9,
        "from": [0.5, 0.5, 1], "to": [0.4, 0.5, 1.2], "lines": ["The sea is wide.", "The sea is cold."]}]}}"#;
    let talks = format!(r#""talks": {{"meet": {{"reel": "world", "ask": "ask", "replies": {REPLIES}}}}}"#);
    assert_eq!(story_with(&format!("{talks}, {reel}")), Vec::<String>::new());
}

#[test]
fn a_talk_naming_no_scene_or_reel_is_refused() {
    let talks = r#""talks": {"meet": {"reel": "nowhere", "ask": "gone", "replies": [
        {"kind": "seek", "say": "Where?", "scene": "lost"}, {"kind": "carry", "say": "Go.", "scene": "bye", "ends": true}]}}"#;
    assert_eq!(
        story_with(talks),
        [
            "talk \"meet\" plays the reel \"nowhere\", which no story holds",
            "talk \"meet\" asks with the scene \"gone\", which no story holds with a line",
            "talk \"meet\", reply 1 answers with the scene \"lost\", which no story holds with a line",
        ]
    );
}

#[test]
fn a_talks_replies_are_two_to_four_with_one_carry_on_last() {
    let reply = |kind: &str, ends: bool| {
        format!(r#"{{"kind": "{kind}", "say": "Aye.", "scene": "why"{}}}"#, if ends { r#", "ends": true"# } else { "" })
    };
    let talk =
        |replies: &[String]| format!(r#""talks": {{"meet": {{"ask": "ask", "replies": [{}]}}}}"#, replies.join(","));
    let carry = reply("carry", true);
    let one = story_with(&talk(std::slice::from_ref(&carry)));
    assert_eq!(one, ["talk \"meet\" lists 1 replies; a talk lists 2 to 4"]);
    let five: Vec<String> = (0..4).map(|_| reply("seek", false)).chain([carry.clone()]).collect();
    assert_eq!(story_with(&talk(&five)), ["talk \"meet\" lists 5 replies; a talk lists 2 to 4"]);
    let first = story_with(&talk(&[carry.clone(), reply("seek", false)]));
    assert_eq!(first, ["talk \"meet\": the one reply that ends it, carry on, is listed last"]);
    let none = story_with(&talk(&[reply("seek", false), reply("details", false)]));
    assert_eq!(none, ["talk \"meet\": the one reply that ends it, carry on, is listed last"]);
    let odd = story_with(&talk(&[reply("carry", false), reply("seek", true)]));
    assert_eq!(
        odd,
        [
            "talk \"meet\", reply 1: only the reply that ends the talk is \"carry\"",
            "talk \"meet\", reply 2: only the reply that ends the talk is \"carry\"",
        ]
    );
}

#[test]
fn a_reply_is_a_short_plain_choice_of_a_known_kind() {
    let long = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen";
    let talks = format!(
        r#""talks": {{"meet": {{"ask": "ask", "replies": [{{"kind": "shout", "say": "{long}", "scene": "why"}},
        {{"kind": "seek", "say": "Wait...", "scene": "why"}}, {{"kind": "carry", "say": " ", "scene": "bye", "ends": true}}]}}}}"#
    );
    assert_eq!(
        story_with(&talks),
        [
            "talk \"meet\", reply 1: kind \"shout\" is not one of details, seek, carry",
            "talk \"meet\", reply 1 holds 15 words; a reply holds 14",
            "talk \"meet\", reply 2 holds an ellipsis: a pause is a full stop",
            "talk \"meet\", reply 3 says nothing: every reply has its words in \"say\"",
        ]
    );
}

#[test]
fn a_reels_lines_may_run_past_a_scenes_eight_but_each_keeps_to_a_line() {
    let lines: Vec<String> = (0..12).map(|_| "\"The Tithe came.\"".to_owned()).collect();
    let reel = |who: &str, lines: &str| {
        format!(
            r#""reels": {{"world": {{"who": "{who}", "plates": [{{"picture": "chart", "seed": 1, "seconds": 6,
            "from": [0.5, 0.5, 1], "to": [0.5, 0.5, 1.1], "lines": [{lines}]}}]}}}}"#
        )
    };
    assert_eq!(
        story_with(&reel("mate", &lines.join(","))),
        Vec::<String>::new(),
        "twelve in a row, by the owner's word"
    );
    let long = "\"one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen\"";
    assert_eq!(
        story_with(&reel("stranger", &format!("{long}, \"Wait \u{2014} there.\", \"\""))),
        [
            "reel \"world\" is told by \"stranger\", who is not a speaker in the cast with a voice",
            "reel \"world\", plate 1, line 1 holds 15 words; a line holds 14",
            "reel \"world\", plate 1, line 2 holds an em dash: a pause is a full stop",
            "reel \"world\", plate 1, line 3 says nothing",
        ]
    );
}

#[test]
fn a_reels_plates_are_pictures_timed_and_framed() {
    let reel = |plates: &str| format!(r#""reels": {{"world": {{"who": "mate", "plates": {plates}}}}}"#);
    assert_eq!(story_with(&reel("[]")), ["reel \"world\" shows no plates"]);
    let bad = r#"[{"picture": "", "seed": 1.5, "seconds": 0, "from": [0.5, 0.5], "to": [0.5, 0.5, 0], "lines": []}]"#;
    assert_eq!(
        story_with(&reel(bad)),
        [
            "reel \"world\", plate 1 names no picture",
            "reel \"world\", plate 1 has no whole seed",
            "reel \"world\", plate 1 lasts no seconds",
            "reel \"world\", plate 1: \"from\" is not [x, y, zoom] with the zoom above zero",
            "reel \"world\", plate 1: \"to\" is not [x, y, zoom] with the zoom above zero",
        ]
    );
}

#[test]
fn talks_and_reels_cannot_hold_the_prototype_key() {
    let found = story_with(r#""talks": {"__proto__": {}}, "reels": {"__proto__": {}}"#);
    assert_eq!(found, ["the talks cannot hold the key \"__proto__\"", "the reels cannot hold the key \"__proto__\""]);
}

#[test]
fn talks_and_reels_not_objects_and_a_talk_on_an_empty_scene_are_refused() {
    assert_eq!(
        story_with(r#""talks": [], "reels": "x""#),
        ["the talks are not an object", "the reels are not an object"]
    );
    let empty = r#""talks": {"meet": {"ask": "none", "replies": [{"kind": "seek", "say": "Where?", "scene": "none"},
        {"kind": "carry", "say": "Go.", "scene": "bye", "ends": true}]}}, "more": {}"#;
    let files = vec![
        (CAST.to_owned(), cast_text()),
        (
            "content/story/one.json".to_owned(),
            format!(r#"{{"scenes": {{"none": [], "bye": [{{"who": "mate", "say": "Go."}}]}}, {empty}}}"#),
        ),
    ];
    let found: Vec<String> = check(&files).into_iter().map(|found| found.message).collect();
    assert_eq!(
        found,
        [
            "talk \"meet\" asks with the scene \"none\", which no story holds with a line",
            "talk \"meet\", reply 1 answers with the scene \"none\", which no story holds with a line",
        ]
    );
}

/// The check's copy of a talk's shape stays the client's own (client/src/speech/talk.ts).
#[test]
fn the_reply_kinds_and_counts_are_the_talks() {
    let talk = include_str!("../../../../client/src/speech/talk.ts");
    let kinds = talk.split("REPLY_KINDS = [").nth(1).and_then(|rest| rest.split(']').next()).expect("REPLY_KINDS");
    let listed: Vec<&str> = kinds.split(',').map(|kind| kind.trim().trim_matches('\'')).collect();
    assert_eq!(listed, REPLY_KINDS);
    assert!(talk.contains(&format!("LEAST_REPLIES = {LEAST_REPLIES};")));
    assert!(talk.contains(&format!("MOST_REPLIES = {MOST_REPLIES};")));
    assert!(talk.contains(&format!("kind === '{CARRY_ON}'")));
}

#[test]
fn a_mission_naming_a_scene_no_story_holds_for_a_bosss_waking_a_fights_talk_or_a_stages_coming_is_refused() {
    let missions = |wakes: &str, heard: &str, calls: &str| {
        let boss = format!(r#""boss": {{"type": "Fixture", "wakes": "{wakes}", "calls": "deck"}}"#);
        let fight = format!(r#"{{"place": "A post", "heard": "{heard}", "waves": [{{"calls": "{calls}"}}]}}"#);
        format!(r#"{{"missions": [{{"id": "fixture", {boss}, "fights": [{fight}]}}]}}"#)
    };
    let checked = |(wakes, heard, calls): (&str, &str, &str)| {
        let files = vec![
            (CAST.to_owned(), cast_text()),
            (
                "content/story/one.json".to_owned(),
                r#"{"scenes": {"deck": [{"who": "mate", "say": "Hold."}]}}"#.to_owned(),
            ),
            (MISSIONS.to_owned(), missions(wakes, heard, calls)),
        ];
        check(&files).into_iter().map(|found| found.message).collect::<Vec<_>>()
    };
    assert_eq!(checked(("deck", "deck", "deck")), Vec::<String>::new());
    assert_eq!(
        checked(("gone", "deck", "deck")),
        ["mission \"fixture\": its boss's \"wakes\" names the scene \"gone\", which no story holds"]
    );
    assert_eq!(
        checked(("deck", "gone", "lost")),
        [
            "mission \"fixture\": fight 0's \"heard\" names the scene \"gone\", which no story holds",
            "mission \"fixture\": fight 0's stage 0's \"calls\" names the scene \"lost\", which no story holds",
        ]
    );
}
