#!/usr/bin/env bash
# Fits the licensed song to the advert.   song.sh afrobeast.mp3 out.wav
# "Afrobeast" by Joseph Sacco, CC BY 4.0 (see ../CREDITS.md). 110.01 bpm, slowed to the film's 108.
# Starts at bar 28, so its drop (bar 32) lands on "The DJ." and its big hit (bar 44) on the logo.
set -e
ffmpeg -v error -y -ss 61.085 -t 42 -i "$1" -af "atempo=0.98173,afade=t=in:d=0.02,afade=t=out:st=38.9:d=1.9,apad,atrim=0:41" -ar 44100 -ac 2 "$2"
