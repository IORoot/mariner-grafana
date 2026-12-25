# Architecture review, 2026-12-24

A review of the code at commit `f5d90da`. These are proposals: none is decided or built. Line numbers are as of that commit.

It uses these words:

- **Module:** anything with an interface and an implementation, from a function up.
- **Interface:** everything a caller must know to use a module, such as its order of calls, and not only its types.
- **Deep:** much behaviour behind a small interface. **Shallow** is the opposite.
- **Seam:** the place where a module's interface lives. An **adapter** is one thing that fits there.
- **Locality:** a change or bug stays in one place. **Leverage:** one implementation serves many callers.

## Top recommendation

Start with 1. It fixes a wrong colour on a monitoring panel, the change is small, and it settles where precedence lives before 2 does the same for data links.

**Risk:** Fixing bug A changes the colour of saved dashboards that have duplicate bindings.

## Bugs found on the way

### A. A replaced binding still colours its object

Two bindings give web the metric cpu. The first reads 95 (red), the later one 5. The label shows 5, but the object is red. If the later one has no data, the label says “no data” but the object does not turn grey. The first design spec says the later one shows.

**Checked:** Reproduced with mapBindings and toLiveState.

### B. A data link with an empty URL blocks the one for all objects

web has its own data link with no URL. It shows a hand, a click does nothing, and the link for all objects does not open either. The editor gives no warning. Import already refuses a row without a URL.

**Checked:** An empty URL was confirmed to lead nowhere. The rest is from reading the code.

### C. Export can drop a binding the panel shows

Bindings with the metrics “cpu” and “cpu ” (a trailing space), or empty and “value”, are two metrics on the panel, with no duplicate warning. Export treats them as one and keeps only the last.

**Checked:** Reproduced with mapBindings and exportList.

## Candidates

### 1. Put “which binding counts” in one module

**Strength:** Strong

**Problem:** mapBindings hands out replaced bindings, and only the text ignores them. The colour and the “no data” state do not.

**Solution:** mapBindings returns only the bindings that count, still warns about the rest, and shares one idea of “same binding” with import and export.

**Wins:**

- Locality: precedence in one module
- Fixes bugs A and C
- One test covers text, colour, no-data
- Callers stop filtering results

**Watch out:** The editor finds each row’s thresholds through these results, so a replaced row still needs its thresholds from somewhere.

**Files:**

- `src/mapping/mapBindings.ts:57-96`
- `src/mapping/thresholds.ts:32-52`
- `src/mapping/liveState.ts:35-42`
- `src/mapping/liveBatch.ts:18-31`
- `src/import/listFormat.ts:35-49`

### 2. Give data links the module bindings already have

**Strength:** Strong

**Problem:** Which data link an object opens is decided inside a React hook, and restated in the editor and in import. The copies differ on an empty URL.

**Solution:** One pure module takes the objects and data links, and says which link each object opens and why any link never will.

**Wins:**

- Locality: one precedence rule
- Fixes bug B
- Precedence tests need no rendering
- Leverage: panel and editor share it

**Files:**

- `src/components/MarinerPanel.tsx:37-54`
- `src/components/LinksEditor.tsx:63-80`
- `src/import/linkFormat.ts:8`
- `src/links/objectLink.ts`

### 3. Move “what is the pointer on” out of the mount’s draw

**Strength:** Worth exploring

**Problem:** About 30 lines in draw keep three variables in step across host listeners and view events, and depend on the order those fire.

**Solution:** One module attaches to a drawn view and reports clicks and hovers by object id. The mount keeps lifecycle, camera and live state.

**Wins:**

- Locality: event order in one place
- labelledObject becomes internal
- Click tests skip the draw cycle

**Files:**

- `src/mariner/marinerMount.ts:219-252`
- `src/mariner/labelledObject.ts`
- `src/mariner/marinerMount.test.ts:653-849`

### 4. Fold liveBatch into liveState

**Strength:** Worth exploring

**Problem:** liveBatch is shallow, and its interface describes a view.update call that the app no longer makes.

**Solution:** toLiveState builds the values itself, keeping the reserved names and the guard for ids such as “constructor”.

**Wins:**

- Interface shrinks by three exports
- Stale comments go
- Tests go through toLiveState

**Files:**

- `src/mapping/liveBatch.ts`
- `src/mapping/liveState.ts:27-33`
- `src/mariner/withLive.ts:12-23`

### 5. Let allObjects own what “all objects” covers

**Strength:** Worth exploring

**Problem:** The module owns the symbol and its name, but “not an area” is written in three places and “known ids plus all objects” in two.

**Solution:** The module also answers which objects “all objects” covers, and whether an id is known.

**Wins:**

- Locality: area rule stated once
- Leverage: five call sites
- Best done with 1 and 2

**Files:**

- `src/allObjects.ts`
- `src/mapping/mapBindings.ts:79`
- `src/components/MarinerPanel.tsx:43`
- `src/import/exportList.ts:17`
- `src/import/planImport.ts:84`
- `src/components/LinksEditor.tsx:65`

### 6. Share one fake Mariner view between the tests

**Strength:** Worth exploring

**Problem:** Two hand-written fakes of the same view behave differently: only one limits flipping to the view from above, and only one raises select.

**Solution:** One fake holds what is known of Mariner’s behaviour. The seam is real: Mariner’s view and the fake are its two adapters.

**Wins:**

- Locality: Mariner upgrades, one fake
- Panel tests get truer behaviour

**Files:**

- `src/mariner/marinerMount.test.ts:8-140`
- `src/components/MarinerPanel.test.tsx:24-104`

## Checked, and best left alone

- **cameraState, fitCamera, sourceProblem, readTable:** Deep already.
- **Merging the two editors:** They share the list, object picker, import and export. Their forms really differ.
- **First wins for data links, last wins for bindings:** Inconsistent, but handled on purpose. Changing it would alter saved dashboards.
- **useListUpdate holding the open row:** Adding and removing rows moves it, so it belongs there.
- **Planning an import twice:** On purpose: the second plan uses the latest list.
