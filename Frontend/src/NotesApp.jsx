import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import "./notes.css";
import { PIN, SC, SHAPES, GROUPS, SEED, tagColor } from "../data.js";
import Icon from "../components/Icon.jsx";
import Ring from "../components/Ring.jsx";
import SectionName from "../components/SectionName.jsx";
import NoteCard from "../components/NoteCard.jsx";
import Editor from "../components/Editor.jsx";
import UserPopUp from "../components/UserPopUp.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import GoogleLogIn from "../components/GoogleLogIn.jsx";
import NotesSkeleton from "../components/NotesSkeleton.jsx";
import PasswordPopUp from "../components/PasswordPopUp.jsx";
import { apiUrl } from "./api.js";
import MaintenancePage from "../components/Maintenance.jsx";

function buildNotesSnapshot(notes, groups) {
  return {
    notes: notes.map((note) => ({
      id: String(note.id),
      clientKey: note.clientKey || `local-${note.id}`,
      title: note.title || "",
      body: note.locked ? "" : note.body || "",
      g: note.g || "General",
      tags: Array.isArray(note.tags) ? note.tags : [],
      pinned: Boolean(note.pinned),
      locked: Boolean(note.locked),
      t: Number(note.t) || Date.now(),
    })),
    groups: groups.map(({ k, c, r }) => ({ k, c, r })),
  };
}

function notesFingerprint(notes, groups) {
  return JSON.stringify({
    notes: notes.map((note) => ({
      id: String(note.id),
      clientKey: note.clientKey || `local-${note.id}`,
      title: note.title || "",
      body: note.body || "",
      g: note.g || "General",
      tags: Array.isArray(note.tags) ? note.tags : [],
      pinned: Boolean(note.pinned),
      t: Number(note.t) || 0,
    })),
    groups: groups.map(({ k, c, r }) => ({ k, c, r })),
  });
}

function updateSavedNoteBody(fingerprint, note, body) {
  if (!fingerprint) return fingerprint;
  try {
    const saved = JSON.parse(fingerprint);
    const clientKey = note.clientKey || `local-${note.id}`;
    saved.notes = saved.notes.map((item) =>
      item.clientKey === clientKey ? { ...item, body } : item,
    );
    return JSON.stringify(saved);
  } catch {
    return fingerprint;
  }
}

/* ---------- app ---------- */
export default function NotesApp() {
  const { user, userLogged, login } = useAuth();
  const [showAuth, setShowAuth] = useState(false);
  const [notes, setNotes] = useState(SEED);
  const [groups, setGroups] = useState(GROUPS);
  const [collapsedSections, setCollapsedSections] = useState({});
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [view, setView] = useState("grid");
  const [sel, setSel] = useState(null);
  const [unlocked, setUnlocked] = useState({});
  const [sb, setSb] = useState({ open: false, hidden: false });
  const [mobile, setMobile] = useState(false);
  const [pop, setPop] = useState(null);
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notesReady, setNotesReady] = useState(false);
  const [notesLoadError, setNotesLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [passwordDialog, setPasswordDialog] = useState(null);
  const [deleteGrants, setDeleteGrants] = useState({});
  const [theme, setTheme] = useState(() => {
    try {
      const t = localStorage.getItem("notes-theme");
      if (t) return t;
    } catch {}
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });
  const nextId = useRef(11),
    timer = useRef(),
    searchRef = useRef(),
    persistedBodies = useRef(new Map()),
    savedSnapshot = useRef("");

  const flash = useCallback((msg, undo) => {
    setToast({ msg, undo });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), undo ? 4500 : 1800);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("notes-theme", theme);
    } catch {}
  }, [theme]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 860px)");
    const sync = () => setMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    const key = (e) => {
      if (e.key === "Escape") {
        setMenu(false);
        setPop(null);
        setSel(null);
      }
      if (
        e.key === "/" &&
        !/INPUT|TEXTAREA/.test(document.activeElement.tagName)
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    const click = () => {
      setMenu(false);
      setPop(null);
    };
    window.addEventListener("keydown", key);
    document.addEventListener("click", click);
    return () => {
      mq.removeEventListener("change", sync);
      window.removeEventListener("keydown", key);
      document.removeEventListener("click", click);
    };
  }, []);

  useEffect(() => {
    if (!user?.email) {
      setNotesReady(false);
      setNotesLoadError("");
      setNotes(SEED);
      setGroups(GROUPS);
      setCollapsedSections({});
      setUnlocked({});
      setDeleteGrants({});
      persistedBodies.current = new Map();
      savedSnapshot.current = "";
      return undefined;
    }

    let active = true;
    setNotesReady(false);
    setNotesLoadError("");
    setNotes([]);
    setGroups(GROUPS);
    savedSnapshot.current = "";
    const loadNotes = async () => {
      try {
        const response = await fetch(apiUrl("/note/notes"), {
          credentials: "include",
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(data.message || "Could not load notes");
        if (!active) return;

        const loadedNotes = (data.allNotes || []).map((item) => ({
          id: String(item.id || item.noteId),
          clientKey: item.clientKey || undefined,
          g: item.g || item.label || "General",
          title: item.title || "",
          body: item.body ?? item.note ?? "",
          tags: Array.isArray(item.tags) ? item.tags : [],
          pinned: Boolean(item.pinned),
          locked: Boolean(item.locked),
          t: Number(item.t) || Date.now(),
        }));
        const loadedGroups = data.allGroups?.length ? data.allGroups : GROUPS;
        savedSnapshot.current = notesFingerprint(loadedNotes, loadedGroups);
        persistedBodies.current = new Map(
          loadedNotes
            .filter((note) => !note.locked)
            .map((note) => [note.clientKey || `local-${note.id}`, note.body]),
        );
        setNotes(loadedNotes);
        setGroups(loadedGroups);
        setUnlocked({});
        setDeleteGrants({});
        setNotesReady(true);
      } catch (error) {
        if (active) {
          setNotes([]);
          setNotesLoadError(error.message || "Could not load notes");
          flash(error.message || "Could not load notes");
        }
      }
    };

    loadNotes();
    return () => {
      active = false;
    };
  }, [user?.email, flash, loadAttempt]);

  const hasUnsavedChanges =
    Boolean(user?.email) &&
    notesReady &&
    savedSnapshot.current !== notesFingerprint(notes, groups);

  const saveNotes = async () => {
    if (!user?.email) {
      setShowAuth(true);
      flash("Sign in to save your notes");
      return;
    }
    if (!notesReady || saving || !hasUnsavedChanges) return;

    const snapshot = buildNotesSnapshot(notes, groups);
    setSaving(true);
    try {
      for (const draft of snapshot.notes) {
        if (/^[a-f\d]{24}$/i.test(draft.id)) continue;

        const clientKey = draft.clientKey;
        const entryResponse = await fetch(apiUrl("/note/entry"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            note: draft.body,
            title: draft.title,
            g: draft.g,
            tags: draft.tags,
            pinned: draft.pinned,
            clientKey,
          }),
        });
        const entryData = await entryResponse.json().catch(() => ({}));
        if (!entryResponse.ok) {
          throw new Error(entryData.message || "Could not create this note");
        }

        const savedId = String(entryData.notesId || entryData.data?.id || "");
        if (!/^[a-f\d]{24}$/i.test(savedId)) {
          throw new Error("The server did not return the saved note ID");
        }
        draft.id = savedId;
        draft.clientKey = entryData.data?.clientKey || clientKey;
        persistedBodies.current.set(clientKey, draft.body);
        setNotes((current) =>
          current.map((note) =>
            (note.clientKey || `local-${note.id}`) === clientKey
              ? { ...note, id: savedId, clientKey: draft.clientKey }
              : note,
          ),
        );
      }

      const response = await fetch(apiUrl("/note/state"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ...snapshot, deleteTokens: deleteGrants }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Could not save notes");

      const savedByKey = new Map(
        (data.allNotes || [])
          .filter((item) => item.clientKey)
          .map((item) => [item.clientKey, item]),
      );
      const nextPersistedBodies = new Map(persistedBodies.current);
      snapshot.notes.forEach((item) => {
        if (!item.locked) nextPersistedBodies.set(item.clientKey, item.body);
      });
      persistedBodies.current = nextPersistedBodies;
      const savedItemsByKey = new Map(
        snapshot.notes.map((item) => [item.clientKey, item]),
      );
      const savedNotesForFingerprint = notes.map((note) => {
        const clientKey = note.clientKey || `local-${note.id}`;
        const saved = savedItemsByKey.get(clientKey);
        return saved
          ? { ...note, id: saved.id, clientKey: saved.clientKey }
          : note;
      });
      savedSnapshot.current = notesFingerprint(
        savedNotesForFingerprint,
        snapshot.groups,
      );
      setNotes((current) =>
        current.map((note) => {
          const clientKey = note.clientKey || `local-${note.id}`;
          const saved = savedByKey.get(clientKey);
          return saved
            ? {
                ...note,
                id: String(saved.id),
                clientKey: saved.clientKey || clientKey,
              }
            : note;
        }),
      );
      flash("Notes saved");
    } catch (error) {
      flash(error.message || "Could not save notes");
    } finally {
      setSaving(false);
    }
  };

  // getUser on reload
  useEffect(() => {
    let cancelled = false;

    if (window.location.pathname === "/maintenance") {
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    const checkAuth = async () => {
      try {
        const response = await fetch(apiUrl("/api/auth/getMe"), {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          return;
        }

        const data = await response.json();

        if (cancelled) return;

        // if (data.loggedIn) {
        const currentUser = {
          email: data.clientUser.email?.trim(),
          name: data.clientUser.name,
          picture: data.clientUser.picture,
        };

        login(currentUser);
        setShowAuth(false);
        // }
      } catch (err) {
        console.error("Authentication check failed:", err);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    checkAuth();

    return () => {
      cancelled = true;
    };
  }, []);

  /* notes */
  const patch = (id, p) =>
    setNotes((ns) => ns.map((n) => (n.id === id ? { ...n, ...p } : n)));
  const edit = (id, p) => patch(id, { ...p, t: Date.now() });
  const star = (n) => {
    patch(n.id, { pinned: !n.pinned });
    flash(n.pinned ? "Removed from starred" : "Added to starred");
  };
  const lock = (n) => {
    const remoteId = /^[a-f\d]{24}$/i.test(String(n.id));
    if (user?.email && !remoteId) {
      flash("Save this note before setting a password.");
      return;
    }
    const clientKey = n.clientKey || `local-${n.id}`;
    if (
      user?.email &&
      !n.locked &&
      persistedBodies.current.get(clientKey) !== n.body
    ) {
      flash("Save your note changes before setting a password.");
      return;
    }
    if (!user?.email) {
      patch(n.id, { locked: !n.locked });
      setUnlocked((u) => ({ ...u, [n.id]: n.locked }));
      flash(n.locked ? "Lock removed" : "Note locked");
      return;
    }
    setPasswordDialog({
      noteId: n.id,
      mode: n.locked ? "unlock" : "lock",
      intent: n.locked ? "remove-lock" : "lock",
    });
  };
  const remove = (n) => {
    const i = notes.indexOf(n);
    const remoteId = /^[a-f\d]{24}$/i.test(String(n.id));
    if (user?.email && remoteId && n.locked && !deleteGrants[n.id]) {
      setPasswordDialog({ noteId: n.id, mode: "unlock", intent: "delete" });
      return;
    }

    setNotes((ns) => ns.filter((x) => x.id !== n.id));
    if (sel === n.id) setSel(null);
    flash(
      user?.email ? "Note removed. Click Save to apply it." : "Note deleted",
      () =>
        setNotes((ns) => {
          const c = [...ns];
          c.splice(i, 0, n);
          return c;
        }),
    );
  };

  const handlePasswordSuccess = (data) => {
    const dialog = passwordDialog;
    const target = notes.find(
      (item) => String(item.id) === String(dialog?.noteId),
    );
    if (!dialog || !target) return;

    setPasswordDialog(null);
    if (dialog.intent === "delete") {
      setDeleteGrants((grants) => ({
        ...grants,
        [target.id]: data.deleteToken,
      }));
      const index = notes.indexOf(target);
      setNotes((current) => current.filter((item) => item.id !== target.id));
      if (sel === target.id) setSel(null);
      flash("Note removed. Click Save to apply it.", () =>
        setNotes((current) => {
          const next = [...current];
          next.splice(index, 0, target);
          return next;
        }),
      );
      return;
    }

    if (dialog.intent === "lock") {
      patch(target.id, { locked: true });
      setUnlocked((current) => ({ ...current, [target.id]: false }));
      flash("Note locked");
      return;
    }

    const unlockedBody = data.data?.[0]?.body ?? target.body;
    savedSnapshot.current = updateSavedNoteBody(
      savedSnapshot.current,
      target,
      unlockedBody,
    );
    patch(target.id, { body: unlockedBody });
    persistedBodies.current.set(
      target.clientKey || `local-${target.id}`,
      unlockedBody,
    );
    setDeleteGrants((grants) => {
      const next = { ...grants };
      if (data.deleteToken) next[target.id] = data.deleteToken;
      else delete next[target.id];
      return next;
    });

    if (dialog.intent === "remove-lock") {
      patch(target.id, { locked: false });
      setUnlocked((current) => ({ ...current, [target.id]: false }));
      flash("Password removed");
      return;
    }

    setUnlocked((current) => ({ ...current, [target.id]: true }));
    flash("Note unlocked");
  };

  const add = (g) => {
    const id = nextId.current++;
    const clientKey = `draft-${Date.now()}-${id}`;
    const tags = filter.startsWith("tag:") ? [filter.slice(4)] : [];
    setCollapsedSections((current) => ({ ...current, [g]: false }));
    setNotes((ns) => [
      {
        id,
        clientKey,
        g,
        title: "",
        body: "",
        tags,
        pinned: false,
        locked: false,
        t: Date.now(),
      },
      ...ns,
    ]);
    setSel(id);
  };
  const unlock = async (id, pin) => {
    const note = notes.find((item) => item.id === id);
    const remoteId = /^[a-f\d]{24}$/i.test(String(id));
    if (user?.email && remoteId && note?.locked) {
      try {
        const response = await fetch(apiUrl("/note/unlock"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ noteId: id, pin }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) return false;
        const unlockedBody = data.data?.[0]?.body ?? "";
        savedSnapshot.current = updateSavedNoteBody(
          savedSnapshot.current,
          note,
          unlockedBody,
        );
        patch(id, { body: unlockedBody });
        persistedBodies.current.set(
          note.clientKey || `local-${note.id}`,
          unlockedBody,
        );
        setDeleteGrants((grants) => ({ ...grants, [id]: data.deleteToken }));
        setUnlocked((current) => ({ ...current, [id]: true }));
        flash("Note unlocked");
        return true;
      } catch {
        return false;
      }
    }
    if (pin !== PIN) return false;
    setUnlocked((current) => ({ ...current, [id]: true }));
    flash("Note unlocked");
    return true;
  };

  /* sections */
  const addSection = () => {
    let k = "New section",
      i = 2;
    while (groups.some((g) => g.k === k)) k = `New section ${i++}`;
    setGroups((gs) => [
      ...gs,
      { k, c: SC[gs.length % SC.length], r: SHAPES[gs.length % 3] },
    ]);
    setRenaming(groups.length);
  };
  const commitName = (i, value) => {
    setRenaming(null);
    const v = value.trim(),
      old = groups[i].k;
    if (!v || v === old) return;
    if (groups.some((g, j) => j !== i && g.k.toLowerCase() === v.toLowerCase()))
      return flash(`A section named “${v}” already exists`);
    setNotes((ns) => ns.map((n) => (n.g === old ? { ...n, g: v } : n)));
    setGroups((gs) => gs.map((g, j) => (j === i ? { ...g, k: v } : g)));
    setCollapsedSections((current) => {
      if (!(old in current)) return current;
      const next = { ...current };
      const wasCollapsed = next[old];
      delete next[old];
      if (wasCollapsed) next[v] = true;
      return next;
    });
  };
  const removeSection = (i) => {
    if (groups.length < 2) return flash("Keep at least one section");
    const g = groups[i],
      to = groups[i === 0 ? 1 : 0].k;
    setCollapsedSections((current) => {
      if (!(g.k in current)) return current;
      const next = { ...current };
      delete next[g.k];
      return next;
    });
    const moved = notes.filter((n) => n.g === g.k).map((n) => n.id);
    setNotes((ns) =>
      ns.map((n) => (moved.includes(n.id) ? { ...n, g: to } : n)),
    );
    setGroups((gs) => gs.filter((_, j) => j !== i));
    flash(
      `Section deleted${moved.length ? `. ${moved.length} note${moved.length > 1 ? "s" : ""} moved to ${to}` : ""}`,
      () => {
        setGroups((gs) => {
          const c = [...gs];
          c.splice(i, 0, g);
          return c;
        });
        setNotes((ns) =>
          ns.map((n) => (moved.includes(n.id) ? { ...n, g: g.k } : n)),
        );
      },
    );
  };

  /* derived */
  const showAll = filter === "all" && !query.trim();
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (filter === "star" && !n.pinned) return false;
        if (filter === "locked" && !n.locked) return false;
        if (filter.startsWith("tag:") && !n.tags.includes(filter.slice(4)))
          return false;
        if (!q) return true;
        const text = n.locked && !unlocked[n.id] ? "" : n.body; // locked notes are not searchable by content
        return `${n.title} ${n.tags.join(" ")} ${text}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.t - a.t);
  }, [notes, filter, query, unlocked]);
  const tagCounts = useMemo(() => {
    const m = {};
    notes.forEach((n) => n.tags.forEach((t) => (m[t] = (m[t] || 0) + 1)));
    return m;
  }, [notes]);
  const note = notes.find((n) => n.id === sel);
  const groupOf = (n) => groups.find((g) => g.k === n.g) || groups[0];
  const heading =
    { all: "All notes", star: "Starred", locked: "Locked" }[filter] ||
    `#${filter.slice(4)}`;

  const openPop = (e, kind, id) => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    setPop({
      kind,
      id,
      top: Math.min(r.bottom + 4, innerHeight - (kind === "sec" ? 190 : 150)),
      left: Math.max(8, Math.min(r.right - 176, innerWidth - 184)),
    });
  };
  const toggleSidebar = () =>
    mobile
      ? setSb((s) => ({ ...s, open: !s.open }))
      : setSb((s) => ({ ...s, hidden: !s.hidden }));
  const pickFilter = (f) => {
    setFilter(f);
    setSb((s) => ({ ...s, open: false }));
  };

  const NavRow = ({ f, icon, label, count }) => (
    <button
      className="row"
      aria-pressed={filter === f}
      onClick={() => pickFilter(f)}
    >
      {icon}
      {label}
      <span className="n">{count}</span>
    </button>
  );
  const recent = [...notes].sort((a, b) => b.t - a.t).slice(0, 5);
  const popNote =
    pop?.kind === "note" ? notes.find((n) => n.id === pop.id) : null;
  const popSec = pop?.kind === "sec" ? groups[pop.id] : null;

  if (
    (loading || (userLogged && !notesReady && !notesLoadError)) &&
    location.pathname !== "/maintenance"
  ) {
    return (
      <main style={{ padding: 40 }}>
        <NotesSkeleton />
      </main>
    );
  }

  if (loading && location.pathname !== "/maintenance") {
    return (
      <main style={{ padding: 40 }}>
        <NotesSkeleton />
      </main>
    );
  }

  if (
    import.meta.env.VITE_MAINTENANCE_MODE === "true" &&
    location.pathname !== "/maintenance"
  ) {
    return <MaintenancePage />;
  }

  return (
    <>
      <div
        className={`shell${sb.hidden ? " nosb" : ""}${sb.open ? " sbopen" : ""}`}
      >
        <aside className="side">
          <div className="sbtop">
            Notes
            <button
              className="ib"
              onClick={toggleSidebar}
              aria-label="Hide sidebar"
            >
              <Icon n="side" />
            </button>
          </div>
          <nav>
            <NavRow
              f="all"
              icon={<Icon n="all" />}
              label="All notes"
              count={notes.length}
            />
            <NavRow
              f="star"
              icon={<Icon n="star" />}
              label="Starred"
              count={notes.filter((n) => n.pinned).length}
            />
            <NavRow
              f="locked"
              icon={<Icon n="lock" />}
              label="Locked"
              count={notes.filter((n) => n.locked).length}
            />
            <div className="sh2">Tags</div>
            {Object.keys(tagCounts)
              .sort()
              .map((t) => (
                <NavRow
                  key={t}
                  f={`tag:${t}`}
                  icon={
                    <span className="tg" style={{ background: tagColor(t) }}>
                      #
                    </span>
                  }
                  label={t}
                  count={tagCounts[t]}
                />
              ))}
            <div className="sh2">Recent notes</div>
            {recent.map((n) => (
              <button
                key={n.id}
                className="row rec"
                onClick={() => {
                  setSb((s) => ({ ...s, open: false }));
                  setSel(n.id);
                }}
              >
                <span>{n.title || "Untitled"}</span>
                {n.pinned && <Icon n="star" c="f st" />}
              </button>
            ))}
          </nav>
        </aside>

        <main className="main">
          <div className="mtop">
            <button
              className="ib"
              onClick={toggleSidebar}
              aria-label="Show sidebar"
              style={{ display: mobile || sb.hidden ? "" : "none" }}
            >
              <Icon n="side" />
            </button>
            <h1>{heading}</h1>
            {/* <button
              className="txt"
              onClick={() => flash("Sharing is not part of this preview")}
            >
              Share
            </button> */}
            <button
              className="save-action"
              type="button"
              onClick={saveNotes}
              disabled={
                saving || (userLogged && (!notesReady || !hasUnsavedChanges))
              }
              aria-label={saving ? "Saving notes" : "Save notes"}
              title={userLogged ? "Save note changes" : "Sign in to save notes"}
            >
              <Icon n="save" />
              <span>{saving ? "Saving…" : "Save"}</span>
            </button>
            <div className="seg">
              <button
                aria-label="Grid view"
                aria-pressed={view === "grid"}
                onClick={() => setView("grid")}
              >
                <Icon n="grid" />
              </button>
              <button
                aria-label="Board view"
                aria-pressed={view === "board"}
                onClick={() => setView("board")}
              >
                <Icon n="board" />
              </button>
            </div>
            <button
              className="ib"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={
                theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
            >
              <Icon n={theme === "dark" ? "sun" : "moon"} />
            </button>
            <div className="profile">
              {userLogged ? (
                <>
                  <button
                    className="avatar"
                    aria-label="Open profile menu"
                    aria-expanded={menu}
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenu(!menu);
                    }}
                  >
                    <img className="useProfileImg" src={user.picture} />
                  </button>

                  {menu && <UserPopUp />}
                </>
              ) : (
                <div className="authBtn">
                  <button
                    className="login-btn"
                    id="login"
                    type="button"
                    onClick={() => setShowAuth(true)}
                  >
                    Login
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className={`scroll${view === "board" ? " board" : ""}`}>
            <div className="hello">
              Hi {user?.name?.trim().split(/\s+/)[0] || "there"} 👋
            </div>
            <label className="sb">
              <Icon n="search" />
              <input
                ref={searchRef}
                type="text"
                placeholder="Search notes and tags"
                aria-label="Search notes"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <kbd>/</kbd>
            </label>

            <div className="secs">
              {userLogged && notesLoadError ? (
                <div className="empty note-load-error" role="alert">
                  <b>Could not load your notes</b>
                  <br />
                  {notesLoadError}
                  <button
                    className="pri"
                    type="button"
                    onClick={() => setLoadAttempt((attempt) => attempt + 1)}
                  >
                    Retry
                  </button>
                </div>
              ) : (
                groups.map((g, i) => {
                  const items = visible.filter((n) => n.g === g.k);
                  const collapsed = Boolean(collapsedSections[g.k]);
                  if (!items.length && !showAll) return null;
                  return (
                    <section className="sec" key={g.k}>
                      <div className="sh">
                        <button
                          className="ib section-collapse"
                          type="button"
                          aria-expanded={!collapsed}
                          aria-label={`${collapsed ? "Expand" : "Minimize"} ${g.k} section`}
                          title={`${collapsed ? "Expand" : "Minimize"} section`}
                          onClick={() =>
                            setCollapsedSections((current) => ({
                              ...current,
                              [g.k]: !current[g.k],
                            }))
                          }
                        >
                          <Icon
                            n={collapsed ? "chevronRight" : "chevronDown"}
                          />
                        </button>
                        <Ring g={g} />
                        <SectionName
                          name={g.k}
                          editing={renaming === i}
                          onStart={() => setRenaming(i)}
                          onCommit={(v) => commitName(i, v)}
                        />
                        {collapsed && (
                          <span
                            className="section-count"
                            aria-label={`${items.length} notes`}
                          >
                            {items.length}
                          </span>
                        )}
                        <button
                          className="ib plus"
                          onClick={() => add(g.k)}
                          aria-label={`New note in ${g.k}`}
                        >
                          <Icon n="plus" />
                        </button>
                        <button
                          className="ib"
                          onClick={(e) => openPop(e, "sec", i)}
                          aria-label="Section options"
                        >
                          <Icon n="dots" c="f" />
                        </button>
                      </div>
                      {!collapsed && (
                        <div className="grid">
                          {showAll && i === 0 && (
                            <button className="newc" onClick={() => add(g.k)}>
                              <Icon n="plus" />
                              New note
                            </button>
                          )}
                          {items.map((n) => (
                            <NoteCard
                              key={n.id}
                              n={n}
                              g={groupOf(n)}
                              hidden={n.locked && !unlocked[n.id]}
                              onOpen={() => setSel(n.id)}
                              onMenu={(e) => openPop(e, "note", n.id)}
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  );
                })
              )}
              {showAll && !(userLogged && notesLoadError) && (
                <button className="addsec" onClick={addSection}>
                  <Icon n="plus" />
                  New section
                </button>
              )}
              {!visible.length &&
                !showAll &&
                !(userLogged && notesLoadError) && (
                  <div className="empty">
                    <b>No notes found</b>
                    <br />
                    Try a different search or filter, or create a new note.
                  </div>
                )}
            </div>
          </div>
        </main>
      </div>

      <div
        className={`scrim${sel || sb.open ? " on" : ""}`}
        onClick={() => {
          setSel(null);
          setSb((s) => ({ ...s, open: false }));
        }}
      />

      <aside className={`panel${note ? " open" : ""}`} aria-label="Note editor">
        {note && (
          <Editor
            key={note.id}
            note={note}
            groups={groups}
            locked={note.locked && !unlocked[note.id]}
            passwordRequired={Boolean(user?.email)}
            onClose={() => setSel(null)}
            onChange={(p) => edit(note.id, p)}
            onStar={() => star(note)}
            onLock={() => lock(note)}
            onDelete={() => remove(note)}
            onUnlock={(pin) => {
              if (user?.email) {
                setPasswordDialog({
                  noteId: note.id,
                  mode: "unlock",
                  intent: "unlock",
                });
              } else {
                return unlock(note.id, pin);
              }
            }}
          />
        )}
      </aside>

      {passwordDialog && (
        <PasswordPopUp
          mode={passwordDialog.mode}
          intent={passwordDialog.intent}
          noteId={passwordDialog.noteId}
          onClose={() => setPasswordDialog(null)}
          onSuccess={handlePasswordSuccess}
        />
      )}

      {pop && (popNote || popSec) && (
        <div
          className="pop"
          style={{ top: pop.top, left: pop.left }}
          onClick={(e) => e.stopPropagation()}
        >
          {popNote && (
            <>
              <button
                onClick={() => {
                  setPop(null);
                  star(popNote);
                }}
              >
                <Icon n="star" />
                {popNote.pinned ? "Remove star" : "Star"}
              </button>
              <button
                onClick={() => {
                  setPop(null);
                  lock(popNote);
                }}
              >
                <Icon n={popNote.locked ? "unlock" : "lock"} />
                {popNote.locked ? "Remove lock" : "Lock"}
              </button>
              <button
                className="dg"
                onClick={() => {
                  setPop(null);
                  remove(popNote);
                }}
              >
                <Icon n="trash" />
                Delete
              </button>
            </>
          )}
          {popSec && (
            <>
              <button
                onClick={() => {
                  setPop(null);
                  setRenaming(pop.id);
                }}
              >
                <Icon n="edit" />
                Rename section
              </button>
              <div className="sw">
                {SC.map((c) => (
                  <button
                    key={c}
                    className={`swb${c === popSec.c ? " on" : ""}`}
                    style={{ background: c }}
                    aria-label="Use this color"
                    onClick={() => {
                      setGroups((gs) =>
                        gs.map((g, j) => (j === pop.id ? { ...g, c } : g)),
                      );
                      setPop(null);
                    }}
                  />
                ))}
              </div>
              <button
                className="dg"
                onClick={() => {
                  setPop(null);
                  removeSection(pop.id);
                }}
              >
                <Icon n="trash" />
                Delete section
              </button>
            </>
          )}
        </div>
      )}

      <div className={`toast${toast ? " show" : ""}`} role="status">
        {toast && (
          <>
            <span>{toast.msg}</span>
            {toast.undo && (
              <button
                onClick={() => {
                  toast.undo();
                  setToast(null);
                }}
              >
                Undo
              </button>
            )}
          </>
        )}
      </div>

      <GoogleLogIn open={showAuth} onClose={() => setShowAuth(false)} />
    </>
  );
}
