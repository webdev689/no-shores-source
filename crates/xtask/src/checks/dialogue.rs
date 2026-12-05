use super::Problem;
use serde_json::{Map, Value};
use std::collections::BTreeMap;

/// Where the story's lines live: the cast (each speaker's name and voice) and every mission's scenes beside it.
pub const STORY_ROOT: &str = "content/story/";
const CAST: &str = "content/story/cast.json";
/// The quests, whose lines are scenes of the story: every scene they name is checked with the rest, and so is the text
/// they put on the screen.
pub const QUESTS: &str = "content/quests/quests.json";
/// The story missions, whose moments are scenes of the story: the line its boss wakes with and the bark he calls his
/// foes with (`boss.wakes`, `boss.calls`), the talk overheard at each fight (`heard`) and the bark each of its later
/// stages comes in with (`waves`' `calls`).
pub const MISSIONS: &str = "content/quests/missions.json";
const MISSION_SCENE_FIELDS: [&str; 2] = ["wakes", "calls"];
/// The fields of a quest, a task or a goal that name a scene, a speaker, or words shown on the screen.
const SCENE_FIELDS: [&str; 13] =
    ["begin", "start", "end", "scene", "greet", "shout", "mount", "lost", "late", "wrong", "noticed", "seen", "story"];
const SPEAKER_FIELDS: [&str; 1] = ["who"];
const SHOWN_FIELDS: [&str; 6] = ["name", "task", "text", "kind", "words", "quote"];
/// The shown field a keeper signs, a quest's card's quote: a line of theirs, held to a line's words.
const SIGNED_FIELD: &str = "quote";

/// The Dialogue rule's numbers: words a line, words a bark, lines one speaker says in a row, lines a scene.
const LINE_WORDS: usize = 14;
const BARK_WORDS: usize = 4;
const TURN_LINES: usize = 2;
const SCENE_LINES: usize = 8;
/// A talk's replies (client/src/speech/talk.ts): how many, their kinds, and the kind of the one that ends the talk.
const LEAST_REPLIES: usize = 2;
const MOST_REPLIES: usize = 4;
const REPLY_KINDS: [&str; 3] = ["details", "seek", "carry"];
const CARRY_ON: &str = "carry";

/// What the speech system reads (client/src/speech/cast.ts), so the check refuses all it would refuse: a story it
/// cannot read would not start at all. The emotes it knows, a voice's numbers (all but the spread above zero), and
/// the shortest syllable that can swell and fall.
const EMOTES: [&str; 7] = ["alert", "question", "fear", "anger", "cheer", "pain", "silence"];
const VOICE_NUMBERS: [&str; 5] = ["pitchHz", "spreadHz", "muffleHz", "volume", "syllableS"];
const MAY_BE_ZERO: &str = "spreadHz";
const SHORTEST_SYLLABLE_S: f64 = 0.04;
/// The key a plain object cannot keep as its own: the speech system refuses a speaker, a voice or a scene so named.
const PROTOTYPE_KEY: &str = "__proto__";

/// A dash or a trailing-off the rule keeps out: a pause is a full stop.
const BANNED: [(&str, &str); 11] = [
    ("\u{2014}", "an em dash"),
    ("\u{2013}", "an en dash"),
    ("\u{2012}", "a figure dash"),
    ("\u{2015}", "a horizontal bar"),
    ("\u{2E3A}", "a two-em dash"),
    ("\u{2E3B}", "a three-em dash"),
    ("\u{FE58}", "a small em dash"),
    (" - ", "a spaced hyphen standing as a dash"),
    ("--", "a double hyphen"),
    ("\u{2026}", "an ellipsis"),
    ("...", "an ellipsis"),
];

fn problem(file: &str, message: String) -> Problem {
    Problem::new("dialogue", file, None, message)
}

/// A voice's numbers as the speech system needs them to be heard.
fn check_voice(key: &str, voice: &Value) -> Vec<String> {
    let Some(fields) = voice.as_object() else { return vec![format!("voice \"{key}\" is not an object")] };
    let mut found = Vec::new();
    for number in VOICE_NUMBERS {
        let given = fields.get(number).and_then(Value::as_f64);
        let usable = given.is_some_and(|value| value > 0.0 || (value == 0.0 && number == MAY_BE_ZERO));
        if !usable {
            found.push(format!("voice \"{key}\" has no usable {number}"));
        }
    }
    if fields.get("syllableS").and_then(Value::as_f64).is_some_and(|seconds| seconds < SHORTEST_SYLLABLE_S) {
        found.push(format!(
            "voice \"{key}\" has a syllableS under {SHORTEST_SYLLABLE_S} s, too short to swell and fall"
        ));
    }
    found
}

/// The cast as the speech system reads it: what it would refuse, and the speakers who can say a line.
fn check_cast(cast: &Value) -> (Vec<Problem>, Vec<String>) {
    let empty = Map::new();
    let mut found = Vec::new();
    let mut part = |name: &str| {
        let part = cast.get(name).and_then(Value::as_object);
        if part.is_none() {
            found.push(format!("the cast's {name} are not an object"));
        }
        part.unwrap_or(&empty)
    };
    let (voices, speakers) = (part("voices"), part("speakers"));
    for (name, part) in [("voices", voices), ("speakers", speakers)] {
        if part.contains_key(PROTOTYPE_KEY) {
            found.push(format!("the cast's {name} cannot hold the key \"{PROTOTYPE_KEY}\""));
        }
    }
    for (key, voice) in voices {
        found.extend(check_voice(key, voice));
    }
    let mut voiced = Vec::new();
    for (key, speaker) in speakers.iter().filter(|(key, _)| *key != PROTOTYPE_KEY) {
        if speaker.get("name").and_then(Value::as_str).is_none() {
            found.push(format!("speaker \"{key}\" has no name"));
        }
        match speaker.get("voice").and_then(Value::as_str) {
            Some(voice) if voice != PROTOTYPE_KEY && voices.contains_key(voice) => voiced.push(key.clone()),
            voice => found.push(format!(
                "speaker \"{key}\" has no voice: \"{}\" is not in the cast's voices",
                voice.unwrap_or_default()
            )),
        }
    }
    (found.into_iter().map(|message| problem(CAST, message)).collect(), voiced)
}

/// What JavaScript's `trim()` strips, which counts a line of only these as no words.
fn blank(mark: char) -> bool {
    mark.is_whitespace() || mark == '\u{feff}'
}

/// One line's problems: its speaker, its words and marks, its kind and its emote.
fn check_line(at: &str, line: &Value, speakers: &[String]) -> Vec<String> {
    if !line.is_object() {
        return vec![format!("{at} is not an object")];
    }
    let mut found = Vec::new();
    let who = line.get("who").and_then(Value::as_str).unwrap_or_default();
    if !speakers.iter().any(|speaker| speaker == who) {
        found.push(format!("{at}: \"{who}\" is not a speaker in the cast with a voice"));
    }
    let kind = line.get("kind");
    let bark = kind.and_then(Value::as_str) == Some("bark");
    if kind.is_some() && !bark {
        found.push(format!("{at}: kind {} is not \"bark\"", kind.map(Value::to_string).unwrap_or_default()));
    }
    if let Some(emote) = line.get("emote")
        && !emote.as_str().is_some_and(|name| EMOTES.contains(&name))
    {
        found.push(format!("{at}: emote {emote} is not one of {}", EMOTES.join(", ")));
    }
    let Some(said) = line.get("say").and_then(Value::as_str).filter(|said| !said.trim_matches(blank).is_empty()) else {
        found.push(format!("{at} says nothing: every line has its words in \"say\""));
        return found;
    };
    let (kind, most) = if bark { ("a bark", BARK_WORDS) } else { ("a line", LINE_WORDS) };
    found.extend(check_words(at, said, kind, most));
    found
}

/// Words said or shown held to the rule: `most` words at most (`kind` names what holds them), and no dash or ellipsis.
fn check_words(at: &str, said: &str, kind: &str, most: usize) -> Vec<String> {
    let mut found = Vec::new();
    let words = said.split_whitespace().count();
    if words > most {
        found.push(format!("{at} holds {words} words; {kind} holds {most}"));
    }
    for (mark, name) in BANNED {
        if said.contains(mark) {
            found.push(format!("{at} holds {name}: a pause is a full stop"));
        }
    }
    found
}

/// The words of `value`, when it holds any but spaces.
fn words_of(value: Option<&Value>) -> Option<&str> {
    value.and_then(Value::as_str).filter(|said| !said.trim_matches(blank).is_empty())
}

/// A talk as the client plays it (client/src/speech/talk.ts): an optional reel first, the scene that asks, then 2 to 4
/// replies, the player's choices, never voiced, each answered by a scene; the one that ends the talk, carry on, last.
fn check_talk(key: &str, talk: &Value, scenes: &BTreeMap<String, &Value>, reels: &[&String]) -> Vec<String> {
    let at = format!("talk \"{key}\"");
    let mut found = Vec::new();
    if let Some(reel) = talk.get("reel") {
        let reel = reel.as_str().unwrap_or_default();
        if !reels.iter().any(|known| *known == reel) {
            found.push(format!("{at} plays the reel \"{reel}\", which no story holds"));
        }
    }
    // A scene with no lines would end the talk unheard.
    let said = |name: &str| scenes.get(name).and_then(|lines| lines.as_array()).is_some_and(|lines| !lines.is_empty());
    let ask = talk.get("ask").and_then(Value::as_str).unwrap_or_default();
    if !said(ask) {
        found.push(format!("{at} asks with the scene \"{ask}\", which no story holds with a line"));
    }
    let replies = talk.get("replies").and_then(Value::as_array).map(Vec::as_slice).unwrap_or_default();
    if !(LEAST_REPLIES..=MOST_REPLIES).contains(&replies.len()) {
        found.push(format!("{at} lists {} replies; a talk lists {LEAST_REPLIES} to {MOST_REPLIES}", replies.len()));
    }
    let ends = |reply: &Value| reply.get("ends").and_then(Value::as_bool) == Some(true);
    if replies.iter().filter(|reply| ends(reply)).count() != 1 || !replies.last().is_some_and(ends) {
        found.push(format!("{at}: the one reply that ends it, carry on, is listed last"));
    }
    for (index, reply) in replies.iter().enumerate() {
        let at = format!("{at}, reply {}", index + 1);
        if !reply.is_object() {
            found.push(format!("{at} is not an object"));
            continue;
        }
        let kind = reply.get("kind").and_then(Value::as_str).unwrap_or_default();
        if !REPLY_KINDS.contains(&kind) {
            found.push(format!("{at}: kind \"{kind}\" is not one of {}", REPLY_KINDS.join(", ")));
        } else if (kind == CARRY_ON) != ends(reply) {
            found.push(format!("{at}: only the reply that ends the talk is \"{CARRY_ON}\""));
        }
        match words_of(reply.get("say")) {
            Some(said) => found.extend(check_words(&at, said, "a reply", LINE_WORDS)),
            None => found.push(format!("{at} says nothing: every reply has its words in \"say\"")),
        }
        let scene = reply.get("scene").and_then(Value::as_str).unwrap_or_default();
        if !said(scene) {
            found.push(format!("{at} answers with the scene \"{scene}\", which no story holds with a line"));
        }
    }
    found
}

/// Whether `value` frames a plate as `[x, y, zoom]`, the zoom above zero.
fn framed(value: Option<&Value>) -> bool {
    match value.and_then(Value::as_array).map(Vec::as_slice) {
        Some([x, y, zoom]) => x.is_number() && y.is_number() && zoom.as_f64().is_some_and(|zoom| zoom > 0.0),
        _ => false,
    }
}

/// A reel, the pictures a talk may play first: told by one voiced speaker, plate after plate, each a picture, its seed,
/// its seconds, the frame it pans from and to, and the lines heard over it. One teller narrates it over the pictures,
/// so its lines may run past a scene's 8 and a turn's 2; each still keeps to a line's words and marks.
fn check_reel(key: &str, reel: &Value, speakers: &[String]) -> Vec<String> {
    let at = format!("reel \"{key}\"");
    let mut found = Vec::new();
    let who = reel.get("who").and_then(Value::as_str).unwrap_or_default();
    if !speakers.iter().any(|speaker| speaker == who) {
        found.push(format!("{at} is told by \"{who}\", who is not a speaker in the cast with a voice"));
    }
    let plates = reel.get("plates").and_then(Value::as_array).map(Vec::as_slice).unwrap_or_default();
    if plates.is_empty() {
        found.push(format!("{at} shows no plates"));
    }
    for (index, plate) in plates.iter().enumerate() {
        let at = format!("{at}, plate {}", index + 1);
        if words_of(plate.get("picture")).is_none() {
            found.push(format!("{at} names no picture"));
        }
        if plate.get("seed").and_then(Value::as_u64).is_none() {
            found.push(format!("{at} has no whole seed"));
        }
        if !plate.get("seconds").and_then(Value::as_f64).is_some_and(|seconds| seconds > 0.0) {
            found.push(format!("{at} lasts no seconds"));
        }
        for end in ["from", "to"] {
            if !framed(plate.get(end)) {
                found.push(format!("{at}: \"{end}\" is not [x, y, zoom] with the zoom above zero"));
            }
        }
        let lines = plate.get("lines").and_then(Value::as_array).map(Vec::as_slice).unwrap_or_default();
        for (place, line) in lines.iter().enumerate() {
            let at = format!("{at}, line {}", place + 1);
            match words_of(Some(line)) {
                Some(said) => found.extend(check_words(&at, said, "a line", LINE_WORDS)),
                None => found.push(format!("{at} says nothing")),
            }
        }
    }
    found
}

/// One scene held to the rule: a list of lines, each line sound, the turns short and the scene short.
fn check_scene(file: &str, scene: &str, lines: &Value, speakers: &[String]) -> Vec<Problem> {
    let Some(lines) = lines.as_array() else {
        return vec![problem(file, format!("scene \"{scene}\" is not a list of lines"))];
    };
    let mut found = Vec::new();
    if lines.len() > SCENE_LINES {
        found.push(format!("scene \"{scene}\" holds {} lines; a scene holds {SCENE_LINES}", lines.len()));
    }
    let (mut last, mut run) = ("", 0);
    for (index, line) in lines.iter().enumerate() {
        let at = format!("scene \"{scene}\", line {}", index + 1);
        found.extend(check_line(&at, line, speakers));
        let who = line.get("who").and_then(Value::as_str).unwrap_or_default();
        run = if who == last { run + 1 } else { 1 };
        if run == TURN_LINES + 1 {
            found.push(format!("{at}: \"{who}\" says more than {TURN_LINES} lines in a row"));
        }
        last = who;
    }
    found.into_iter().map(|message| problem(file, message)).collect()
}

/// Every scene in the story's files keeps to the Dialogue rule's numbers and marks, spoken by a voiced speaker, and
/// the cast and scenes are all the speech system can read; each talk names scenes and a reel the story holds.
pub fn check(files: &[(String, String)]) -> Vec<Problem> {
    let parsed: Vec<(&str, Result<Value, String>)> = files
        .iter()
        .filter(|(path, _)| path.starts_with(STORY_ROOT) && path.ends_with(".json"))
        .map(|(path, text)| (path.as_str(), serde_json::from_str(text).map_err(|error| error.to_string())))
        .collect();
    let mut found = Vec::new();
    let cast = parsed.iter().find(|(path, _)| *path == CAST).and_then(|(_, value)| value.as_ref().ok());
    let speakers = match cast {
        Some(cast) => {
            let (problems, speakers) = check_cast(cast);
            found.extend(problems);
            speakers
        }
        None => Vec::new(),
    };
    let mut named = BTreeMap::new();
    let (mut talks, mut reels) = (Vec::new(), Vec::new());
    let empty = Map::new();
    for (path, value) in &parsed {
        let value = match value {
            Ok(value) => value,
            Err(why) => {
                found.push(problem(path, format!("not JSON the check can read: {why}")));
                continue;
            }
        };
        if *path == CAST {
            continue;
        }
        if cast.is_none() {
            found.push(problem(path, format!("its speakers need the cast, {CAST}")));
        }
        let Some(scenes) = value.get("scenes").and_then(Value::as_object) else {
            found.push(problem(path, "a story file holds its scenes under \"scenes\"".to_owned()));
            continue;
        };
        if scenes.contains_key(PROTOTYPE_KEY) {
            found.push(problem(path, format!("the scenes cannot hold the key \"{PROTOTYPE_KEY}\"")));
        }
        for (scene, lines) in scenes.iter().filter(|(scene, _)| *scene != PROTOTYPE_KEY) {
            found.extend(check_scene(path, scene, lines, &speakers));
            named.insert(scene.clone(), lines);
        }
        for part in ["talks", "reels"] {
            let held = match value.get(part).map(Value::as_object) {
                Some(Some(held)) => held,
                Some(None) => {
                    found.push(problem(path, format!("the {part} are not an object")));
                    &empty
                }
                None => &empty,
            };
            if held.contains_key(PROTOTYPE_KEY) {
                found.push(problem(path, format!("the {part} cannot hold the key \"{PROTOTYPE_KEY}\"")));
            }
            for (key, each) in held.iter().filter(|(key, _)| *key != PROTOTYPE_KEY) {
                if part == "reels" {
                    found.extend(check_reel(key, each, &speakers).into_iter().map(|message| problem(path, message)));
                    reels.push(key);
                } else {
                    talks.push((*path, key, each));
                }
            }
        }
    }
    for (path, key, talk) in talks {
        found.extend(check_talk(key, talk, &named, &reels).into_iter().map(|message| problem(path, message)));
    }
    if let Some((_, text)) = files.iter().find(|(path, _)| path == QUESTS) {
        match serde_json::from_str::<Value>(text) {
            Ok(quests) => {
                found.extend(check_quests(&quests, &named, &speakers));
                found.extend(check_seams(&quests, &named));
            }
            Err(why) => found.push(problem(QUESTS, format!("not JSON the check can read: {why}"))),
        }
    }
    if let Some((_, text)) = files.iter().find(|(path, _)| path == MISSIONS) {
        match serde_json::from_str::<Value>(text) {
            Ok(missions) => found.extend(check_missions(&missions, &named)),
            Err(why) => found.push(problem(MISSIONS, format!("not JSON the check can read: {why}"))),
        }
    }
    found
}

/// The missions' moments: every scene a mission names for its boss's waking or calls, a fight's talk overheard or a
/// stage's coming is one of the story's.
fn check_missions(value: &Value, scenes: &BTreeMap<String, &Value>) -> Vec<Problem> {
    let missions = value.get("missions").and_then(Value::as_array).map(Vec::as_slice).unwrap_or_default();
    let mut found = Vec::new();
    for mission in missions {
        let id = mission.get("id").and_then(Value::as_str).unwrap_or_default();
        let mut named: Vec<(String, &Value)> = Vec::new();
        for field in MISSION_SCENE_FIELDS {
            named.extend(
                mission.get("boss").and_then(|boss| boss.get(field)).map(|at| (format!("its boss's \"{field}\""), at)),
            );
        }
        let fights = mission.get("fights").and_then(Value::as_array).map(Vec::as_slice).unwrap_or_default();
        for (nth, fight) in fights.iter().enumerate() {
            named.extend(fight.get("heard").map(|at| (format!("fight {nth}'s \"heard\""), at)));
            let waves = fight.get("waves").and_then(Value::as_array).map(Vec::as_slice).unwrap_or_default();
            for (stage, wave) in waves.iter().enumerate() {
                named.extend(wave.get("calls").map(|at| (format!("fight {nth}'s stage {stage}'s \"calls\""), at)));
            }
        }
        for (what, at) in named {
            match at.as_str() {
                Some(scene) if scenes.contains_key(scene) => {}
                Some(scene) => found.push(problem(
                    MISSIONS,
                    format!("mission \"{id}\": {what} names the scene \"{scene}\", which no story holds"),
                )),
                None => found.push(problem(MISSIONS, format!("mission \"{id}\": {what} is not a scene's name"))),
            }
        }
    }
    found
}

/// The quests' lines, as the story holds them: every scene a quest, task or goal names is one of the story's, so the
/// lines it speaks are the lines checked above; every speaker it names is in the cast; and every word it shows on the
/// screen keeps the rule's marks out.
fn check_quests(value: &Value, scenes: &BTreeMap<String, &Value>, speakers: &[String]) -> Vec<Problem> {
    let mut found = Vec::new();
    let mut walk = vec![value];
    while let Some(value) = walk.pop() {
        match value {
            Value::Array(items) => walk.extend(items),
            Value::Object(fields) => {
                for (key, field) in fields {
                    let Some(said) = field.as_str() else {
                        walk.push(field);
                        continue;
                    };
                    if SCENE_FIELDS.contains(&key.as_str()) && !scenes.contains_key(said) {
                        found.push(problem(
                            QUESTS,
                            format!("\"{key}\" names the scene \"{said}\", which no story holds"),
                        ));
                    }
                    if SPEAKER_FIELDS.contains(&key.as_str()) && !speakers.iter().any(|speaker| speaker == said) {
                        found.push(problem(QUESTS, format!("\"{key}\" names \"{said}\", who is not in the cast")));
                    }
                    if key == SIGNED_FIELD && said.split_whitespace().count() > LINE_WORDS {
                        found.push(problem(QUESTS, format!("\"{said}\" is over {LINE_WORDS} words")));
                    }
                    if SHOWN_FIELDS.contains(&key.as_str()) {
                        for (mark, named) in BANNED.iter().filter(|(mark, _)| said.contains(mark)) {
                            found.push(problem(QUESTS, format!("\"{said}\" shows {named} ({mark})")));
                        }
                    }
                }
            }
            _ => {}
        }
    }
    found
}

/// The lines heard in a row across a quest's seams, a quest's `begin` then its first task's `start` and each task's
/// `end` then the next task's `start`: one speaker says at most two in a row there too.
fn check_seams(value: &Value, scenes: &BTreeMap<String, &Value>) -> Vec<Problem> {
    let speakers = |scene: &str| -> Vec<&str> {
        let lines = scenes.get(scene).and_then(|lines| lines.as_array()).map(Vec::as_slice).unwrap_or_default();
        lines.iter().map(|line| line.get("who").and_then(Value::as_str).unwrap_or_default()).collect()
    };
    fn named(field: Option<&Value>) -> &str {
        field.and_then(Value::as_str).unwrap_or_default()
    }
    let mut found = Vec::new();
    for quest in value.get("quests").and_then(Value::as_array).into_iter().flatten() {
        let tasks = quest.get("tasks").and_then(Value::as_array).map(Vec::as_slice).unwrap_or_default();
        let mut seams = vec![(named(quest.get("begin")), named(tasks.first().and_then(|task| task.get("start"))))];
        seams.extend(tasks.windows(2).map(|pair| {
            (
                named(pair.first().and_then(|task| task.get("end"))),
                named(pair.last().and_then(|task| task.get("start"))),
            )
        }));
        for (before, after) in seams {
            let (said, then) = (speakers(before), speakers(after));
            let Some(&who) = said.last() else { continue };
            let leading = then.iter().take_while(|speaker| **speaker == who).count();
            let run = said.iter().rev().take_while(|speaker| **speaker == who).count() + leading;
            if leading > 0 && run > TURN_LINES {
                found.push(problem(
                    QUESTS,
                    format!(
                        "quest \"{}\": \"{who}\" says {run} lines in a row across \"{before}\" and \"{after}\"",
                        named(quest.get("id"))
                    ),
                ));
            }
        }
    }
    found
}

#[cfg(test)]
#[path = "dialogue_tests.rs"]
mod tests;
