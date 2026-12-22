#!/bin/zsh
# bl.sh script.py [args]: headless Blender in the isolated profile, without the chatter
S=${PALAIS_WORK:?dossier de travail}/body
HERE=${0:A:h}
export BLENDER_USER_RESOURCES=$S/profile
script=$1; shift
/Applications/Blender.app/Contents/MacOS/Blender -b -t ${T:-5} --python-exit-code 3 -P $HERE/$script -- "$@" 2>&1 | grep --line-buffered -vE "INFO|^Fra|Saved:|^Time:|^$|^Blender 5|quit"
exit ${pipestatus[1]}
