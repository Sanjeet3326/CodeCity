# CodeCity

Interactive local source explorer built with React, Three.js, Python and Tree-sitter.

![CodeCity showing the sample repository as city blocks](docs/screenshots/preview.png)

## Project milestones

- **December 25, 2026** · The first local screenshots show the [city explorer](docs/screenshots/inspect.png), [driving and navigation](docs/screenshots/gps.png), [repair missions](docs/screenshots/repair-console.png) and [pull request review](docs/screenshots/pr-review.png).
- **December 31, 2026** · Reorganized the frontend and backend, improved imports, added edit recovery and project tools, and expanded automated checks.

The initial Git history groups existing local files by feature. Snapshot author dates reflect the latest file modification in each group. Commit dates record the import into Git.

## Run on Windows

Use Node 24 and Python 3.10 or newer. From the project directory, install once, then run.

```powershell
npm.cmd ci
python -m pip install --target .deps -r requirements.txt
npm.cmd start
```

Open [CodeCity](http://127.0.0.1:4173). On an already built checkout, run `python server.py`. Press Ctrl+C to stop the server. This server is for local use only.

## Project layout

- `src/components` contains the React interface. City rendering lives in `src/city`, routing and traffic in `src/driving`, and game rules in `src/missions`.
- `src/project` handles imports, edit recovery and project tools. Styles live in `src/styles`.
- `server.py` starts the local HTTP server. The `backend` package contains parsing, diagnostics, imports and GitHub review logic.
- `tests` contains Python, JavaScript and Edge checks, fixtures and the stress archive. Browser runs write to ignored `test-results/`. Reference screenshots are in `docs/screenshots/`.

## Project tools

Open the wrench in Explorer to inspect groups of files with circular imports. In imported projects, search for literal, case-sensitive text and expand paths to compare before and after. Apply up to 50 files at once. CodeCity checks syntax before updating the local copy. Open Play to download changed files.

Import repo lists up to five recent public GitHub project names in browser local storage. Choose Clear history to remove them. Reopen local folders and ZIP files through the file picker. ZIP imports preserve paths as stored. GitHub snapshots remove the generated wrapper directory.

Turn on **Lower render resolution** under City time to reduce graphics load.

## Explore

Use **Walk** for a street-level visit. Drag to look around and use WASD, arrow keys or the touch controls. Click a tower to read its code. **Map** gives a top-down view, **Orbit** rotates the camera and **Hotspots** starts with the highest estimated complexity.

Click a district label or a folder crosshair to focus. Click a legend color or choose a language to dim unrelated buildings. Press / to search for a file or function, Enter to open the first result and the left or right arrow to visit adjacent results. Use the inspector to jump to a function, follow imports in both directions and retrace links with Back. Escape dismisses the inspector or resets filters.

Drag to orbit, right-drag to pan and scroll to zoom. Select a building to read source and highlight imports. Click an import to follow it. Use the network icon for all dependency routes. Purple road segments connect files, with arcs overhead so you can follow connections hidden behind other buildings. Streets without highlights show block boundaries.

The demo uses generated TypeScript with illustrative revisions. Choose **Import repo** for a public GitHub repository, a local folder or a ZIP archive. Local files are sent only to the local Python server. No credentials are required. GitHub imports use the public API, which can rate-limit requests. The timeline loads snapshots of up to 12 recent commits on demand. Local folders have a single snapshot. A floor corresponds to a detected function up to 30 visible floors. Height scales with the square root of line count relative to the tallest building in each snapshot. Layout can change between revisions.

Tree-sitter handles Python, JavaScript, TypeScript, JSX, TSX, C, C++, C#, Java, Kotlin, Swift, Ruby, Rust, Go, PHP, HTML and CSS. HTML and CSS show structure by file and line count. The complexity estimate counts selected branches, loops and conditional expressions plus one. Dependency detection is best effort for relative JS imports, simple Python modules, C/C++ includes, Java/Kotlin imports, Rust modules, Ruby relative requires and local web assets. Other languages may show no links. For performance, the 3D view draws up to 3,000 dependency arcs and skips road highlighting from 350 files onward. The inspector lists all resolved edges. Dynamic paths, package aliases and some re-exports may be missed. Imports skip several dependency and build directories, minified JS and declarations. Limits are 1,000 files, 150 KB per file, about 12 MB total and a 20 MB compressed archive. Larger projects may show a subset.

## Runtime traffic

Import and static analysis do not execute the project. Running project tests is a separate action for trusted code. To record cross-file calls, run only a trusted Python script yourself, from its project root. To try the included example from CodeCity's directory, run

```powershell
Set-Location tests/fixtures
python ../../record_calls.py main.py
```

Import the fixtures folder. Click the route icon and choose the generated codecity-*.json file. Pink vehicles replay calls on the road network. Click the route icon again to pause traffic. Use the help dialog to replace a trace. Changing revisions clears the trace.

The recorder captures up to 2,000 cross-file Python calls on the current thread. For other runtimes, supply an array of events with project-relative paths and elapsed milliseconds.

```json
[{"from":"main.py","to":"numbers_demo.py","ms":0}]
```

## Checks

Install development tools once with `python -m pip install -r requirements-dev.txt`. Run these checks from the root.

```powershell
npm.cmd run lint
python -m ruff check backend server.py record_calls.py tests/python tests/browser/run.py
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
```

The Edge suite starts and stops a server on port 4173. If CodeCity is already running, use `npm.cmd run test:browser` instead. The suite uses `tests/test-city.zip` for stress testing and mocks GitHub pull requests. Format code with `npm.cmd run format` and `python -m ruff format backend server.py record_calls.py tests/python tests/browser/run.py`.

## Street life and city time

Use Walk to see streetlights, cars, pedestrians, shop windows and trees at street level. The clock in the header controls the sky, moving sun, window lighting, lamps and headlights. A full cycle takes three minutes of active rendering. Select Dawn, Day, Dusk or Night or drag the slider to hold a particular time. Resume cycle restarts automatic time. Cars and pedestrians can be toggled independently. With reduced motion enabled both automatic changes start off.

Ordinary cars and people follow simulated loops around blocks. They do not measure application activity. Pink trace vehicles still represent recorded calls. For large cities, ambient traffic is distributed over at most 100 blocks and real-time shadow maps are disabled when either dimension exceeds seven blocks.

## Drive and visit buildings

Choose **Drive** to use the third-person car. Hold W to accelerate, S to brake and reverse, A or D to steer, and Space to stop. Arrow keys work too. Slow down at intersections. R resets the car to the starting avenue. The small road map shows the car in orange and the nearest file in pale yellow. The speedometer uses an approximate city scale. Driving is arcade-style, with road boundaries and steering assistance. Background vehicles follow lanes and can queue at crosswalks or behind the player.

**Park** switches to walking beside your car. **Drive** returns to the car. Press E to visit the file named in the entry prompt, or select a tower directly in Walk or Drive. From the overhead view, click any building and choose **Enter building**.

Inside, move with WASD and drag to look around. The wall display previews source from the current function. Click an elevator, use the floor list, or press Page Up or Page Down to change functions. A file with no detected functions has a single source floor. Click the display or press E to read the full file at the function's starting line. Escape closes the source view, then leaves the building. The exterior camera stays where you left it.

Run node tests/browser/visit.cjs with the server active for the driving and building browser checks.

## GPS navigation

Choose GPS in the header or press / while driving. Search for a file, a function, or both. Try routes.ts step2 in the sample city. Results show the full file path, function floor and source line. Use the arrow keys and Enter or click a destination. The Explorer also offers Find on GPS, and a file inspector can start a route to the currently selected function.

Follow the cyan line on the street and on the north-up minimap. The yellow dot marks the destination building. A dotted connector links the curbside stop to the building. Distances use the virtual city scale. Guidance recalculates as you drive. Slow down before turns and use Space to brake. The car stops when it first reaches the destination. Release and press the accelerator again to drive away. At Arrived, use E or click Enter. A function destination opens its exact floor. A file destination opens the first floor. Use Read source to see the matching line. Exiting the destination or switching revisions clears navigation. Press the X on the guidance card to cancel anytime.

Run node --test tests/javascript/gps.test.mjs for street routing and missed-turn checks. With the local server running, node tests/browser/gps-check.cjs tests search, driving, arrival, floor selection, source highlighting and mobile cancellation.



## Autopilot

Choose a GPS destination and turn on Autopilot in the directions card or press P. The simulated car follows the planned streets, slows for turns, yields to traffic and crosswalks and parks at the destination. Press E to enter the selected function floor. Press P again to stop or use manual controls to take over. Changing the route, resetting the car, leaving Drive or opening a dialog disengages automatic driving.

Traffic uses simplified footprints and short-range prediction. The simulation covers background vehicles and pedestrians. Pink trace markers visualize software events and do not occupy traffic lanes. Run node tests/javascript/simulation.mjs to test routes to 81 demo building positions with varied traffic timings. Run node tests/browser/pilot-check.cjs with the server active to test the Autopilot controls and arrival in Edge.

## Repository missions

Import a public GitHub repository, folder or ZIP. The number beside Play counts static findings in the loaded revision. Choose Play, then a repository mission. Follow the route or press P, press E at the building and use the lift to find the target function. File-level findings open in the lobby. Choose Debug file to edit the local copy. Rescan with Ctrl+Enter, then Apply locally. The game refreshes the file, function floors and missions. The roof indicator turns green when the last warning clears.

CodeCity saves repository drafts and applied edits to session storage. After refreshing, reimport the same project in the same tab and select the same revision. Recovery checks the project name, import type, path, revision and original file contents. Reopen the mission to continue a draft. Identically named local projects with identical files can share drafts. Download edits before closing the tab or if storage is unavailable. Folder and ZIP imports support local edits and downloads. CodeCity leaves the original folder alone.

### Open a pull request from a building

Import a public GitHub repository and open its latest revision. After Rescan clears the warning, choose **Test & open PR** in the editor. You can also reach it from the mission result or Play menu after applying a repair locally. Review the diff for all pending changes on this revision, including the current repair.

Only run tests on revisions and dependencies you trust. Imported project tests default to Docker with Linux containers. Start Docker Desktop and prepare the images from the CodeCity root.

```powershell
docker pull node:24-bookworm-slim
docker build -t codecity-python:test -f backend/Dockerfile.tests backend
python tests/docker_smoke.py
```

The runner mounts a disposable checkout, limits CPU, memory and processes, and uses a non-root user. npm ci can reach the network. Test commands run offline. CodeCity passes no GitHub token to the container. Tests that require network services or additional packages may need a customized image. Missing Docker produces an error.

For trusted projects, explicitly enable the original native runner by setting `$env:CODECITY_TEST_RUNNER = "native"` before starting CodeCity in PowerShell. Native tests run with your user permissions and can access local files and the network. Run `Remove-Item Env:CODECITY_TEST_RUNNER` and restart to return to Docker.

* Node projects need a root package.json test script. A root npm lockfile triggers npm ci with install scripts disabled before npm test. Without a lockfile the runner calls npm test directly.
* Python projects can run pytest or unittest discovery. Install additional dependencies in the image or in the server interpreter for native mode. Unittest uses tests/ when present.
* The runner fetches the full revision archive, including test files omitted from the city view. It supports up to 60 MB uncompressed, 12,000 archive entries, 50 changed files and three minutes per command. Symlinks are unsupported. The review expires after 20 minutes.

After a passing run, choose a new branch name, edit the PR title and description, and confirm the source and destination. **Create pull request** uses the active GitHub CLI account (gh auth login). You need permission to create branches and pull requests in that repository. The app creates a fresh branch at the tested revision, commits the reviewed source edits there using the PR title as the commit message, and opens a pull request into the default branch. It never merges the pull request. The result links to GitHub, and the city shows a local preview while the default branch history remains unchanged.

If the default branch has moved, save your edits and reimport before retesting. If a branch name is taken, choose another. If branch creation succeeds but opening the PR fails, keep the review open and retry there. CodeCity remembers the created branch during the review and checks for an existing PR before repeating a failed PR request. Closing a review does not delete a branch on GitHub.

Tree-sitter reports the first potential syntax issue per file. Once the file parses, CodeCity checks up to 100 findings per file. Checks include literal zero divisors where the grammar supports them, duplicate keys in Python dictionaries and JavaScript or TypeScript objects, direct comparisons to NaN in JavaScript and TypeScript, and shared mutable defaults in Python. These are potential bugs. Coverage depends on language and syntax. No project code runs during a rescan.

## City repairs

In the latest sample city choose Play and Street lighting. Follow the GPS or press P for Autopilot. Press E at the pin, select the requested function in the lift and choose Debug function. Compare expected and actual results, edit the function and choose Run tests or press Ctrl+Enter. Use Restore building after all tests pass. The rooftop beacon turns green and the next level unlocks. Tram gates covers boundary conditions and Power grid covers loops and accumulation.

The three faults are built into the sample. The editor interprets a bounded subset of JavaScript with Acorn and a local evaluator. Keep the function signature intact. Passing the test cases unlocks the next level and saves your solution in browser storage for this origin. Replay opens the original bug in the editor. Your last successful solution remains in the city until you restore another one. Repository missions edit a local copy. The original files remain untouched.

## Patch Run

Choose Play, then Start run. Follow the GPS to the yellow marker using the driving controls or press P for Autopilot. At the entrance press E, choose the requested function in the lift and open Run check. You can review the code before answering. Complete three stops with at least one life left. Each wrong answer costs a life and breaks the streak. A correct answer earns 100 points plus 25 per previous consecutive success and 25 for an unassisted leg. Best scores stay in this browser. Pause to resume or quit to free exploration.

The sample city asks you to predict function outputs. Imported repositories use questions about the displayed source and detected structure. Patch Run never executes or changes imported files. Small repositories can repeat a building. Files without detected functions have one source floor.

Street signs identify files. Cars represent sampled local dependencies and pedestrians represent detected functions, with files as a fallback. Click them in street view to inspect their code. Tree sizes reflect function counts and warm streetlights mark blocks with resolved imports. These mappings illustrate the project structure. Pink trace markers show recorded calls.

Run npm test for parser, tracing, GPS, game and traffic checks. With Microsoft Edge installed and npm start running on port 4173, use npm run test:browser in a second terminal for browser playthroughs.
