# Testing on a real phone

What an emulator can't show. **None of this has been done yet**: note the phone, its Android version and the date when you do it. Allow about 45 minutes.

| Phone | Android | Navigation | Date | Tester |
| --- | --- | --- | --- | --- |
| | | gestures / 3 buttons | | |

Install with `adb install -r build/workoutnow-1.0.0.apk`, or copy the APK to the phone and open it.

**1. Installation and first launch**
- [ ] The icon looks right on the home screen, also as a themed icon (Android 13 and later)
- [ ] First launch: splash screen, then Train, in the phone's language, within a few seconds
- [ ] The equipment cards show their exercise counts (the library was installed)
- [ ] Nothing is hidden by the camera cutout, rounded corners or navigation bar

**2. The five tabs**
- [ ] Train, Cardio, Splits, Log and Me open and scroll smoothly
- [ ] Back returns to Train from another tab, then leaves the app; back closes sheets, dialogs and detail screens one at a time

**3. A workout**
- [ ] Build one, start it, type weights with the phone's keyboard: the row you type in stays visible
- [ ] Tick a set: a short vibration, the rest timer starts
- [ ] The last three seconds of a rest beep, and its end vibrates longer, **also with music playing** (the music must go on)
- [ ] The screen stays on during a rest longer than the phone's screen timeout
- [ ] Lock the phone for a minute, unlock: time and rest are right
- [ ] Close the app from the recent apps, open it, resume: everything is there
- [ ] Finish and save: it is in Log, and the numbers there changed

**4. Cardio**
- [ ] Start *20 / 10 intervals*: beeps and vibration at each change, countdown right against a watch over 5 minutes
- [ ] Pause, resume, skip, lock and unlock, a phone call or an alarm in between
- [ ] Finish and save: the minutes count in Cardio and Log

**5. Languages**
- [ ] Arabic: everything from right to left, letters joined, nothing cut off
- [ ] Type a weight with an Arabic keyboard, with its own digits
- [ ] French: no English left, no label cut off

**6. Light and dark**
- [ ] The button in the header changes the whole app at once, status bar and navigation bar included
- [ ] The choice is kept after closing the app
- [ ] Light is readable outdoors, dark in a dim room

**7. Me**
- [ ] Goal, profile and training days change the targets and the recommended split
- [ ] Log today's weight and an earlier day's; delete one
- [ ] kg to lb and back

**8. PDF report**
- [ ] *Share PDF*, in each language: send it to yourself with a mail app and with a messenger, open what arrives
- [ ] *Save to phone*, open the file from the Files app
- [ ] Cancel the share sheet and the folder picker: no error, the button works again

**9. Offline and storage**
- [ ] Airplane mode: build and finish a workout, open an exercise, make a PDF
- [ ] Restart the phone: history, profile, weights, plan, theme and language are still there
- [ ] Install the APK again over itself: nothing is lost

**10. Other phones, if you can**
- [ ] A small or older one (Android 7 to 11), a 32-bit one, a large one with text at its largest

Report what fails with the phone, the Android version, the language, the theme and the steps, in the [issues](https://github.com/youssefsina/WorkoutNow-Android-App/issues).
