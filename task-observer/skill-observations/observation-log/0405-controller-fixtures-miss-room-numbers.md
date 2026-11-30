
**Second instance, same session:** after merging a worker whose fix changed gear's `settle_words`, the controller's
checkout ran `server/dwellingHost.test.ts` on its old `target/` WebAssembly room and the new refund test failed
(1 of 13); `npm run -s fixtures` rebuilt it and all 13 passed. Any merge that touches `crates/` needs the fixtures
rebuilt in the controller's checkout before its page or server tests mean anything.
