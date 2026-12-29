# TrackWorks

TrackWorks is a browser-based planner for LEGO and compatible train tracks. Arrange pieces on a stud-based canvas, connect their ends, and keep a running inventory of your layout.

![TrackWorks workspace showing a 151-piece layout](screenshots/layout-workspace.png)

*The layout canvas, track library, and live inventory in TrackWorks.*

## Get started

1. Open [index.html](index.html) in a modern browser.
2. Explore the example oval and siding, or choose **New layout** to start with an empty canvas.
3. Drag a track from the library onto the canvas. You can also select a library piece and click to place it.

There is no installation or build step. The editor uses HTML, CSS, JavaScript, and SVG.

## Editing a layout

| Action | How to do it |
| --- | --- |
| Connect tracks | Move a track end within 5 studs of an available end. Blue markers indicate a snap. |
| Rotate or flip | Use the placement or selection controls. Press **R** to rotate, **H** to flip left to right, or **V** to flip top to bottom. **F** remains a shortcut for vertical flip. Selected pieces flip together around their shared center. |
| Select multiple pieces | In select mode, Shift-click pieces or drag a box across them. Ctrl/Cmd-click also toggles a piece. Shift-drag adds a box to the selection. |
| Move a selection | Drag any selected piece. The group stays together and can snap from any free end. |
| Copy and paste | Select one or more tracks and choose **Copy** or press **Ctrl/Cmd+C**. Choose **Paste** or press **Ctrl/Cmd+V**, move the preview, and click to place the copies. Press **Esc** to cancel. Copies remain available during the editor session. |
| Align to the grid | Select tracks and use **Snap selection to grid** between Pan and Grid. Each connected group aligns to the nearest 8-stud grid point and 90° direction while keeping its connections. |
| Deselect | Choose **Deselect all**, click empty space, or press **Esc**. |
| Remove pieces | Select them and choose **Delete**, or press **Delete**. |
| Clear the layout | Choose **Clear all pieces** in Live Inventory and confirm. Use **Undo** to restore the layout. |
| Navigate | Hold **Space** and left-drag to pan temporarily in any editing mode. You can also enable pan mode, middle-drag, or Alt-drag. Scroll to zoom, or use the zoom and fit buttons. |
| Change track view | Use the **Centerline view** button beside Undo and Redo to switch between detailed tracks and centerlines with small endpoint markers. The view preference is saved locally. |
| Undo or redo | Use the toolbar or **Ctrl+Z** and **Ctrl+Y**. |

The inventory below the canvas counts each track type as you edit. Use the canvas toolbar to toggle the grid, switch views, paste tracks, or enable pan mode. Press **Ctrl/Cmd+A** in select mode to select all tracks.

## Track library

![Track library and track artwork](screenshots/track-library.svg)

*Generated library preview using the editor’s track artwork.*

| Piece | Geometry |
| --- | --- |
| Straight | 16 studs |
| Curved R40 | 40-stud centerline radius, 22.5° per piece |
| Curved R56 | 56-stud centerline radius, 22.5° per piece |
| Curved R72 | 72-stud centerline radius, 11.25° per piece |
| Left and right switches | 32-stud straight route, 22.5° diverging route |
| Double crossover | Nominal 32 × 24 studs, four ends on two centerlines 16 studs apart |

All layout coordinates use studs. A full circle needs 16 R40 or R56 pieces, or 32 R72 pieces. Switch branches and crossover routes are approximated with smooth curves. Physical connector details, elevation, and train clearance are outside the current model.

## Saving and opening

Changes are stored in the browser’s local storage when available. Choose **Save file** to download a portable JSON layout and **Open** to load one. Version 2 files include the new pieces and remain compatible with version 1 layouts.

## Project files

- `index.html` — editor interface
- `styles.css` — responsive, VS Code–inspired dark styling
- `app.js` — track geometry, rendering, snapping, and layout editing
- `screenshots/layout-workspace.png` — screenshot of the editor and a 151-piece layout
- `screenshots/` — additional generated SVG previews
- `tools/generate-previews.cjs` — regenerates the previews from the editor’s track renderer with Node.js
- `tools/test-multiselect.cjs` — automated checks for selection, snapping, rendering, pan, and copy/paste
- `tools/test-switch-geometry.cjs` — regression checks for switch connections and loop closure

To refresh the SVG previews after changing track artwork, run `node tools/generate-previews.cjs`. Run `node tools/test-multiselect.cjs` to check the editor interactions and `node tools/test-switch-geometry.cjs` to check switch geometry.

## Geometry references

- [L-Gauge track geometry](https://l-gauge.org/wiki/index.php/Track_Geometry)
- [BlueBrixx R56](https://www.bluebrixx.com/en/prod/103352/track-curved-r56-16cm-track-set-16-pcs/) and [R72](https://www.bluebrixx.com/en/prod/103353/track-curved-r72-16cm-track-set-32-pcs/)
- [LEGO 7996 crossover instructions](https://www.lego.com/cdn/product-assets/product.bi.core.pdf/4523054.pdf)
- [Monty’s Trains geometry guide](https://montystrains.net/workshop-blog/2018/2/22/track-planning-for-lego-trains-part-2-track-geometry-and-tips-tricks)
