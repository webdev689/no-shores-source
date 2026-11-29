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
    let story = ["content/story/cast.json", "content/story/prologue.json", "content/story/houses.json", QUESTS];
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
