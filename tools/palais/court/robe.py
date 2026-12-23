"""His robe, by the emperor's tailor. Same args as ../emperor/robe.py: quality last_second name [options]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common
sys.path.insert(0, common.EMPEROR); path = os.path.join(common.EMPEROR, 'robe.py')
exec(compile(open(path).read(), path, 'exec'), dict(globals(), __file__=path, __name__='__main__'))
