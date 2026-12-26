# Compare Excalidraw with its package

Three commands, from the top of this repo. You need Docker, git and Rust. The build takes some minutes.

```
git clone https://github.com/excalidraw/excalidraw /tmp/excalidraw && git -C /tmp/excalidraw checkout -q c2afe49
docker build -t excalidraw-sample -f samples/excalidraw/verify/Dockerfile /tmp/excalidraw
samples/excalidraw/verify/run.sh excalidraw-sample samples/excalidraw/product.package --requests 300
```

The data of Excalidraw is in the browser, so the adapter drives a real browser without a window. It presses keys, moves the
pointer and picks files, like a person.

- [Dockerfile](Dockerfile) builds the app, a small page that uses the component of the npm package, and Chromium.
- [adapter.py](adapter.py) knows how to ask for each step, and how to read the store: the shapes in memory, with the deleted
  ones, and the pictures in IndexedDB. It has three browsers with the app, each with its own storage, and one with the small page.
- [run.sh](run.sh) runs all of it in one container, in a network without internet, and removes everything at the end.
- `ALL=1` before `run.sh` also asks for what the package cannot say exactly, such as a file that holds the same shapes as the
  drawing. Then you see more differences. They are in `evidence.md`, under "Nearly exact".

What stands in for something else:

- The server that keeps the shared copies is another product. The adapter plays it, with short codes.
- The browser has no file picker that writes to the disk, like Firefox. So files come as downloads.
- The adapter sets the selection, and closes dialogs, by itself. The package says nothing about these.

Not compared: the live rooms. They need the collaboration server and Firestore, which are other products. A shared copy with
pictures needs Firebase Storage, so it is left out too.

We planted five faults in copies of Excalidraw, such as "the words stay when their box is deleted" and "the browser saves only three
shapes". Each one was found. Two of the five were tried before the last small corrections of the package and the adapter, and not again.
