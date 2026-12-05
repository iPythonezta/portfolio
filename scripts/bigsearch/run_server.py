import os, sys
sys.path.insert(0, r"D:\Projects\BigSearchServer")
os.chdir(r"D:\Projects\BigSearchServer")
import config
config.CONFIG["PORT"] = int(os.environ.get("PORT", 5100))
import main
main.main()
