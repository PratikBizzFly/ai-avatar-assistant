import urllib.request
import zipfile
import os
import shutil

zip_url = "https://github.com/guansss/pixi-live2d-display/archive/refs/heads/master.zip"
zip_path = "master.zip"
extract_dir = "pixi-live2d-display-master"
target_dir = os.path.join("frontend", "assets", "hiyori")

def download_and_extract():
    if os.path.exists(target_dir):
        print(f"Avatar already downloaded at {target_dir}")
        return

    print("Downloading Live2D Avatar repository (this may take a minute)...")
    try:
        urllib.request.urlretrieve(zip_url, zip_path)
    except Exception as e:
        print(f"Failed to download: {e}")
        return
        
    print("Extracting files...")
    with zipfile.ZipFile(zip_path, 'r') as zip_ref:
        zip_ref.extractall(".")
        
    print("Moving avatar assets to frontend/assets/hiyori...")
    os.makedirs(os.path.join("frontend", "assets"), exist_ok=True)
    
    source_hiyori = os.path.join(extract_dir, "docs", "assets", "hiyori")
    if os.path.exists(source_hiyori):
        shutil.move(source_hiyori, target_dir)
        
    print("Cleaning up...")
    os.remove(zip_path)
    shutil.rmtree(extract_dir)
    print("Avatar downloaded successfully and is now hosted locally!")

if __name__ == "__main__":
    download_and_extract()
