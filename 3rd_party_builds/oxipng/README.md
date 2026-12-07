# oxipng → WebAssembly

Builds the PNG and APNG optimiser from [jSquash](https://github.com/jamsinclair/jSquash)'s oxipng
wrapper (Apache-2.0) around [oxipng](https://github.com/shssoichiro/oxipng) (MIT). The published
`@jsquash/oxipng` package resolves oxipng 9.1.1. This build uses 9.1.5, because 9.1.2 fixed a defect
in optimised APNGs. It builds only the single-threaded variant, because the site sends no COOP/COEP
headers and so can never run the threaded one (`docs/technical-design.md` §7.3).

Only our own files live here. `build.sh` fetches jSquash into `.source/` (gitignored) at a pinned
commit. The output is committed, so a normal `pnpm build` needs neither Rust nor network access:

- `src/pipeline/codecs/oxipng-9.1.5.wasm`
- `src/pipeline/codecs/oxipng-wasm.generated.js` (wasm-bindgen's loader, with the WASM file name
  changed to the one above)
- `src/pipeline/codecs/oxipng-wasm.generated.d.ts`

## Rebuild

```sh
pnpm build:oxipng
```

Needs git, network access, rustup, wasm-pack and Homebrew LLVM. The script checks each version
before building and prints the command or setting that fixes a mismatch. It refuses to copy a WASM
whose SHA-256 differs from the recorded one, leaving that WASM in `.source/` instead.

| Input     | Pinned to                                                                                  |
| --------- | ------------------------------------------------------------------------------------------ |
| jSquash   | `da47a2be3b302beb5a5ae164a2ab7aa21a041d90` (2026-01-05)                                    |
| oxipng    | 9.1.5, with every other crate, by `Cargo.lock` here (libdeflate-sys 1.26.1)                |
| Rust      | `nightly-2026-10-02` (`rustc 1.101.0-nightly (c36f14571 2026-10-01)`)                      |
| C         | Homebrew LLVM 20.1.5 `clang` and `llvm-ar`, for libdeflate (`LLVM_BIN` overrides the path) |
| wasm-pack | 0.13.1, which fetches wasm-bindgen 0.2.92 and wasm-opt version 117                         |

The build is reproducible on one machine: a rebuild on 2026-12-07 gave output byte-identical to
the files committed on 2026-10-02.

| Output                       | SHA-256                                                            |
| ---------------------------- | ------------------------------------------------------------------ |
| `oxipng-9.1.5.wasm`          | `ba1c4db734a50aac845ba98cc356c82f83ddf1d3d22d02e3a54deaa35e3bafb1` |
| `oxipng-wasm.generated.js`   | `2104fdf3ca0d914ff59af132a91e02bdcffa5f28c893cc180f08410b9dfc1d58` |
| `oxipng-wasm.generated.d.ts` | `cf6ca03a0496c002eeaf914bd99a490b2895d026243795ee051ba72ddf853da4` |

## What the pins are for

- **`Cargo.lock`** is upstream's lock after `cargo update -p oxipng --precise 9.1.5`. Running that
  command again would let other crates move, so the lock is committed rather than regenerated.
  `--locked` stops the build if it no longer fits upstream's `Cargo.toml`.
- **The nightly is dated** because upstream's `rust-toolchain` file says only `nightly`.
  `RUSTUP_TOOLCHAIN` overrides that file.
- **The C compiler changes the bytes.** Apple clang 21 builds a working WASM, but a different one.
  Apple's `ar` cannot be used at all: it writes no symbol index for wasm objects, so the link fails
  with undefined `libdeflate_*` symbols. `CC_wasm32_unknown_unknown` and
  `AR_wasm32_unknown_unknown` apply LLVM's tools to the wasm32 build only.
- **`CFLAGS=-DUNALIGNED_ACCESS_IS_FAST=1`** comes from upstream's own `build.sh`.

Upstream's `build.sh` also builds the threaded variant, and its `package.json` then appends `pre.js`,
a Node and Cloudflare Workers shim, to the loader. This build does neither.

## Upgrading

1. In `.source/packages/oxipng/codec`, run `cargo update -p oxipng --precise <version>` and copy the
   resulting `Cargo.lock` here.
2. Change `WASM_NAME` in `build.sh` and delete the old WASM. The loader's reference to the file
   comes from the same name.
3. Run the build. It fails on the hash and prints the new one. Put that hash in
   `EXPECTED_WASM_SHA256` and run the build again to copy the output.
4. Check PNG and APNG output in the app. Then record the new hashes here and in
   `docs/technical-design.md` §7.3.
