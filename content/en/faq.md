# Frequently Asked Questions

This tool compresses and converts your images, one at a time or in large batches, right in your browser. There's nothing to install and no account to create: open the page, add your images and download the results.

The app is still being improved. Where something doesn't fully work yet, the answer below says so.

## 1. What is this app?

**What does this tool do?**
It shrinks the file size of your images — and can convert them to a different format, resize them, rotate them or crop them — without uploading anything anywhere.

**Do I need to install anything or create an account?**
No. It runs in your browser, with no sign-up, no login and no history saved between visits.

**Is there a desktop version too?**
Yes. The [desktop app](/desktop) is for very large batches or very large files, without the limits a browser has. This web tool works well on its own for everyday use.

**Can I change the language?**
Yes. The app is available in English, Japanese, Simplified Chinese, Russian, French, German, Brazilian Portuguese and Spanish. It opens in your browser's language if that's one of them, and otherwise in English. To change it, use the **Language** menu under **Additional options**, or the language links at the bottom of pages like this one. Your browser remembers your choice.

## 2. Privacy

**Do my images ever leave my device?**
No. Your images are processed entirely in your browser and are never uploaded. While you work, your browser keeps temporary copies on your device. They're deleted when you remove the images, when you press **Clear temporary data and start again**, or the next time you open the tool. Your images only leave your device if you press **Share** and pick an app to send them to. See our [Privacy Policy](/privacy) for the details.

**What does Share do, and where do my images go?**
Share opens your device's share menu, so you can send your finished images to another app, such as a messaging app, email or cloud storage. The app hands the images to your device and sends nothing itself. We can't see which app you choose.

**Does the app track me or send analytics about my images?**
No. There are no accounts, tracking cookies or fingerprinting. The website counts visits anonymously, without cookies, so we know roughly how many people use it. Nothing about your images — not their content, names or sizes — is ever sent to us or anyone else. See our [Privacy Policy](/privacy).

**Is it safe to use this in a private/incognito window?**
Yes. In private windows, some browsers (Firefox and Safari) don't let websites store temporary files, so the app keeps your results in memory instead. Because of that, it may handle fewer or smaller images at once. If the browser has no room for an image you add, that image isn't added and the app tells you why.

**Can it hide faces in my photos?**
Yes. Under **Additional options**, turn on **Hide faces** and choose whether to blur faces or cover them with a smiley. This all happens on your device. It can miss a face or cover something that isn't one, so check the preview before saving. In **Edit** you can remove a cover, or drag over a face it missed to hide it. Faces in animated images aren't hidden.

## 3. Files, formats & folders

**Which image formats can I upload?**
JPEG, PNG (including animated PNG), WebP (still and animated), AVIF (still images only), GIF (still and animated), and iPhone/iPad HEIC and HEIF photos. It can also open BMP, TIFF, JPEG XL and JPEG 2000 files, but it can't save in those formats. Animated AVIF files aren't supported: the app turns them away with a message rather than quietly keeping only the first frame.

**Which formats can I save to?**
JPEG, PNG, WebP, AVIF (still images only) and GIF.

**Can I upload iPhone photos (HEIC)?**
Yes. HEIC and HEIF photos open like any other photo. The app can't save in HEIC, so they're saved as JPEG unless you choose a different format.

**What happens if I leave the format set to "Don't change" but the app can't save that original format?**
It's saved as JPEG instead, and the app shows you which format it actually used.

**Can I upload a whole folder instead of picking files one by one?**
Yes. The app finds every image inside, including in subfolders, and keeps the same folder structure in your download. This has been tested in Chrome, Firefox and Safari on a computer.

**What happens to files the app can't read, like Photoshop files or camera RAW files?**
They're listed as skipped, with the reason, so you know they weren't silently ignored. Files that aren't images at all, such as documents or videos, are simply left out. Camera RAW files vary: some (such as Canon and Panasonic) are recognized and skipped straight away, while others look like ordinary TIFF images, so the app tries to open them and reports them as failed if it can't.

**Is there a limit on how many images or how large a batch I can process?**
Yes. A batch can hold up to 500 images. Each image can be up to 100 MB and about 67 megapixels on a computer, or about 52 megapixels on a phone. An animation can have up to 500 frames, and a folder you add can hold up to 2,000 files. If something is over a limit, the app tells you and leaves it out, rather than letting your browser tab crash. The [desktop app](/desktop) has none of these limits.

## 4. Compression & quality

**How do I control the output file size — quality or an exact size?**
Either. Pick a quality level with the slider, or set a maximum file size for each image. The size is a maximum, not an exact target: the app finds the best quality that stays under it.

**Does the quality slider mean the same thing for every format?**
Mostly. For JPEG, WebP and AVIF it's a simple quality dial. For PNG, it controls how much the app may reduce the number of colors to save space, and it stays careful even at the low end so images don't look banded. At the top of the slider, PNG (from 85) and WebP (above 95) switch to lossless: a perfect, pixel-for-pixel copy. JPEG and AVIF are never lossless; the top of the slider just gives them the highest quality.

**If I ask for an exact file size, will it always hit that exact number?**
No. The size you set is a maximum: results can be smaller, but never bigger. If an image can't get under it, the image is skipped rather than saved too big. For a single still image, Preview may suggest a way to make it fit, such as saving it as JPEG or making it smaller. If a PNG is already under your size, the app still tries to shrink it without losing any quality; other images that already fit are left as they are.

**Can I target a specific file size for any format, or only some?**
Every output format supports a maximum file size.

**Will the app ever hand me back a bigger file than the one I uploaded?**
It can, if you ask for a change such as new dimensions, a rotation, a crop or a different format. With a maximum file size set, the result is never over that size. If nothing about the image would change, the app keeps your original whenever re-saving it wouldn't make it smaller.

**Is AVIF's highest-quality ("lossless") setting really lossless?**
No. This version can't save lossless AVIF, so the highest setting gives a very high-quality result rather than a perfect copy. Lossless PNG and WebP are true pixel-for-pixel copies.

## 5. Resizing, rotating & cropping

**What resizing options are there?**
Keep the original size, fit within a maximum long edge, or set a fixed width or fixed height. The other side adjusts automatically so the image keeps its shape.

**Will resizing ever make my image bigger than it started?**
Only if you set a fixed width or height larger than the image. "Fit within long edge" only ever shrinks. A crop can also come out larger if you zoom out past the edges of the image; the empty space is filled with a background color.

**What's the smallest area I can crop?**
16 pixels in each direction.

**If I rotate an image, does my existing crop stay?**
No. Rotating resets the crop to the whole image and resets the zoom. If you picked an aspect ratio, it stays selected and fits the rotated image.

**If I crop an image, does the batch resize setting still apply to it?**
No. A crop sets that image's exact size, so the batch resize setting is ignored for it.

**If I only rotate an image without cropping it, does the batch resize setting still apply?**
Yes. Only a crop overrides the resize setting.

**What fills the empty corners if I crop or zoom out past the edges of my image?**
A color you choose, or transparency if the output format supports it. JPEG has no transparency, so it always gets a solid color.

## 6. Animated images (GIF, animated WebP, animated PNG)

**Will my animated GIF/WebP/PNG still animate after compressing?**
Yes. Frame timing and looping are kept. JPEG and AVIF can't hold animations here, so by default animated images are saved as animated WebP instead. A **WebP for animated images** checkbox appears under the format menu for those two formats. If you untick it, only the first frame is saved, and the app warns you.

**Does the quality slider affect animated PNG?**
No. Animated PNGs are always saved at full, lossless quality, because lowering their quality could cause visible banding.

**Are any frames ever dropped to hit a smaller file size?**
No, frames are never removed.

**Can I rotate or crop an animated image?**
Not in this version. Rotating and cropping only work on still images.

**Will the timing between frames be perfectly preserved?**
Almost. GIF stores frame timing in hundredths of a second, so very short or precise delays are rounded slightly when saving as GIF. The app doesn't currently tell you when this happens.

## 7. Metadata & color

**Does the app preserve EXIF metadata, like camera info or GPS location?**
Usually not. Hidden details such as camera information and GPS location (often called EXIF metadata) are removed from every image the app re-saves, for privacy and to save space. One exception: when the app keeps your original file (marked "Original kept" or "Original optimized losslessly"), that file can still contain those details, including GPS location. We plan to fix this.

**Does rotating an image add a rotation tag, like phone cameras do, or does it actually turn the pixels?**
It turns the pixels, so the image looks right in every viewer.

**Will colors look right after compressing?**
Yes. If your image has a color profile, it's kept whenever the output format allows it. Images without one are treated as standard color (sRGB), which is right for almost all photos.

**What about the newer wide-color formats used by recent iPhones and AVIF photos (like Display P3)?**
Most photos, including those from iPhones, carry a color profile and keep their colors. A smaller group of HEIC and AVIF photos describe their colors in a newer way, without a profile. These convert correctly to AVIF, but converting them to JPEG, PNG, WebP or GIF currently fails with an error. This is a known gap.

**Does GIF support transparency the same way PNG or WebP does?**
Only partly. In a GIF, each pixel is either fully see-through or fully solid, with nothing in between. Soft edges, like a drop shadow, become hard when saved as GIF, and the app doesn't currently warn you.

**If I compress a Live Photo or a portrait-mode photo from an iPhone, what happens to the extra depth or motion data?**
Only the main photo is saved. The depth data from portrait photos and the motion part of a Live Photo aren't kept.

## 8. Browser & device support

**Which browsers does this work in?**
It has been tested in Chrome, Firefox and Safari on Mac; Chrome, Edge and Firefox on Windows; and Chrome and Firefox on Linux. In Safari, GIF compression very occasionally produces a larger file than usual. The image is still correct, just bigger.

GNOME Web on Linux opens the site and you can move around it, but compressing images in it hasn't been tested yet.

On Windows, when you press Share, pick an app from the list, such as WhatsApp or Outlook. The **Copy** button in that window doesn't actually copy your images. To save the files to your computer, use **Download**.

**Does it work on an iPhone or iPad?**
Yes. It works in our testing on iPhone and iPad, including sharing, though we've tested less there than on computers and Android.

**Does it work on an Android phone?**
Yes. We tested on a mid-range Samsung phone (5.5 GB of memory, Android 16, Chrome). It compressed photos of up to about 50 megapixels into every format, and sharing to other apps worked. An older phone, or one with less memory, may manage less.

**Will processing a large batch crash my browser tab?**
It shouldn't. The app saves results to your device's storage as it goes instead of holding everything in memory, and on computers memory use stayed flat even with several gigabytes of results. Phones have less memory, which is why their per-image limit is lower. If a batch is still too much for your browser, the app is designed to stop and tell you rather than crash.

**Is there anything to watch out for when downloading in Firefox?**
Yes, one thing. If you press the browser's Back button after compressing and choose **Download and leave**, Firefox sometimes doesn't save the file, and by then the results are gone. This isn't fixed yet. To be safe, press **Download** on the results screen first, check that the file arrived, and only then leave. You can press **Download** again if nothing arrived. We haven't seen this in Chrome or Safari.

**Do I need a powerful computer or a graphics card?**
No. Everything runs on your device's normal processor inside the browser. No graphics card is needed.

## 9. Open source & licensing

**Is this app open source?**
Yes, under the GNU AGPL v3 license.

**Can I see the source code?**
Yes. The [project's source code]({{sourceUrl}}) is public and linked in the footer of every page. The [credits page](/credits) lists every library the app includes, with its license and a link to its source.
This copy of the site was built from [version {{sourceCommit}}]({{sourceCommitUrl}}) of that source code.
Nothing about the project is private.

**What other software does this rely on?**
A few well-known open-source image libraries do the actual opening, compressing and animating. Each one is credited on the [credits page](/credits), with its license and a link to its source.

## 10. Contributing & contact

**Can I help translate the app into my language?**
Yes, we'd welcome that. The app is in English, Japanese, Simplified Chinese, Russian, French, German, Brazilian Portuguese and Spanish for now. Open a pull request on [GitHub]({{sourceUrl}}), or email [{{supportEmail}}](mailto:{{supportEmail}}) to tell us which language you'd like to help with.

**Can I contribute to the software itself, for example a bug fix or support for a newer image format?**
Yes. Open a pull request on [GitHub]({{sourceUrl}}), or email [{{supportEmail}}](mailto:{{supportEmail}}) first if you'd like to talk the idea through.

**Can I use AI tools to write my changes?**
Yes, and we encourage it: the project is set up to work well with AI coding assistants. But a programmer has to make the changes and the decisions. An AI tool must not decide how the app is built or what it should do. Only open a pull request if you understand every change in it and can explain and defend it yourself.

**How can I contact you?**
Email [{{supportEmail}}](mailto:{{supportEmail}}) with questions, feedback or bug reports. If a problem involves a particular image, you can attach it; the [Privacy Policy](/privacy) explains how we handle it.
