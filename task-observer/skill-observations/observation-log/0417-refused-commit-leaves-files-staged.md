
**Second instance (same session, PR #306's CI fix):** a single commit's 104-character first line was refused again; the
files stayed staged and the push that followed in the same command pushed nothing ("Everything up-to-date"). Caught by
reading the output, not by the chain stopping.
