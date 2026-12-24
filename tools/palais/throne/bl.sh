#!/bin/zsh
# bl.sh script.py [args]: headless Blender, factory settings
S=${PALAIS_WORK:?dossier de travail}/dragon
HERE=${0:A:h}
script=$1; shift
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -t ${T:-7} --python-exit-code 3 -P $HERE/$script -- "$@" 2>&1 | grep --line-buffered -vE "INFO|^Fra|Saved:|^Time:|^$|^Blender 5|quit|Deprecation|use_nodes|Baking map"
exit ${pipestatus[1]}
