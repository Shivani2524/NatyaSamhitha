import sys
import os
from PIL import Image

def main():
    input_path = "/home/shivani/Downloads/freepng-digital-file-458065d794a2c5e96/lotus-png-abstract-lotus-flower-flat-syle-vector.png"
    output_path = "frontend/public/lotus.png"

    if not os.path.exists(input_path):
        print(f"Error: Input file {input_path} does not exist!")
        sys.exit(1)

    print(f"Processing colored transparent lotus from {input_path}...")
    img = Image.open(input_path).convert("RGBA")
    width, height = img.size
    print(f"Original dimensions: {width}x{height}")

    # Find bounding box of non-transparent pixels to crop tightly
    bbox = img.getbbox()
    if bbox:
        print(f"Bounding box: {bbox}")
        cropped = img.crop(bbox)
    else:
        cropped = img
        print("Warning: BBox not found, using original image.")

    c_w, c_h = cropped.size
    print(f"Cropped dimensions: {c_w}x{c_h}")

    # Create a square canvas of 1024x1024
    target_size = 1024
    square = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))

    # Calculate scale factor to fit inside 1024x1024 with a margin
    margin = 50
    scale = min((target_size - 2 * margin) / c_w, (target_size - 2 * margin) / c_h)
    new_w = int(c_w * scale)
    new_h = int(c_h * scale)

    resized = cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)
    
    # Paste resized image centered on the square canvas
    offset_x = (target_size - new_w) // 2
    offset_y = (target_size - new_h) // 2
    square.paste(resized, (offset_x, offset_y), resized)

    # Save processed image
    square.save(output_path, "PNG")
    print(f"Successfully processed and saved to {output_path}!")

if __name__ == "__main__":
    main()
