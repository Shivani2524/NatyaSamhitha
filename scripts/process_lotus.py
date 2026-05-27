import sys
import os
from PIL import Image, ImageOps, ImageChops

def main():
    input_path = "/home/shivani/Downloads/ChatGPT Image May 25, 2026, 12_18_50 PM.png"
    output_path = "frontend/public/lotus.png"

    if not os.path.exists(input_path):
        print(f"Error: Input file {input_path} does not exist!")
        sys.exit(1)

    print(f"Processing {input_path}...")
    img = Image.open(input_path).convert("RGBA")
    
    # Thicken lines using a MinFilter (minimum filter expands dark pixels in white backgrounds)
    from PIL import ImageFilter
    rgb_img = img.convert("RGB")
    thickened_rgb = rgb_img.filter(ImageFilter.MinFilter(5))
    img = thickened_rgb.convert("RGBA")
    
    width, height = img.size
    print(f"Original dimensions: {width}x{height}")

    # Convert to grayscale to find boundaries of the black outline
    # Red, Green, Blue channels
    data = img.load()
    
    # Let's find the bounding box of the dark pixels (the lotus drawing)
    # Dark pixel: gray < 180
    min_x, min_y = width, height
    max_x, max_y = 0, 0
    
    for y in range(height):
        for x in range(width):
            r, g, b, a = data[x, y]
            gray = 0.299 * r + 0.587 * g + 0.114 * b
            if gray < 180:  # Dark outline pixel
                if x < min_x: min_x = x
                if y < min_y: min_y = y
                if x > max_x: max_x = x
                if y > max_y: max_y = y

    print(f"Lotus bounding box: x=({min_x}, {max_x}), y=({min_y}, {max_y})")

    # Add a small padding to the bounding box
    padding = 20
    min_x = max(0, min_x - padding)
    min_y = max(0, min_y - padding)
    max_x = min(width, max_x + padding)
    max_y = min(height, max_y + padding)

    # Crop the image to the bounding box
    cropped = img.crop((min_x, min_y, max_x, max_y))
    c_w, c_h = cropped.size
    print(f"Cropped dimensions: {c_w}x{c_h}")

    # Create a square canvas of 1024x1024
    target_size = 1024
    square = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))

    # Calculate scale factor to fit inside 1024x1024 with a margin
    margin = 40
    scale = min((target_size - 2 * margin) / c_w, (target_size - 2 * margin) / c_h)
    new_w = int(c_w * scale)
    new_h = int(c_h * scale)

    resized = cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)
    
    # Paste resized image centered on the square canvas
    offset_x = (target_size - new_w) // 2
    offset_y = (target_size - new_h) // 2
    square.paste(resized, (offset_x, offset_y))

    # Process pixels to remove background grid and color the outline yellow
    # Yellow color: R=255, G=225, B=0
    yellow_r, yellow_g, yellow_b = 255, 225, 0
    
    pixels = square.load()
    for y in range(target_size):
        for x in range(target_size):
            r, g, b, a = pixels[x, y]
            if a == 0:
                continue
                
            gray = 0.299 * r + 0.587 * g + 0.114 * b
            
            # Since the background checkered board is light (gray/white), 
            # and the lines are dark, we can calculate alpha based on darkness:
            # If gray is close to 255 (white/light gray checker), alpha is 0.
            # If gray is dark, alpha is high.
            if gray > 180:
                # Background checkered pattern or empty space
                pixels[x, y] = (0, 0, 0, 0)
            else:
                # Lotus outline pixel. Scale the alpha value for smooth edges
                # A gray value of 0 (pure black) -> alpha 255
                # A gray value of 180 -> alpha 0
                alpha_factor = (180 - gray) / 180.0
                alpha = int(255 * (alpha_factor ** 1.2))
                alpha = max(0, min(255, alpha))
                
                # Make the outline beautiful premium yellow
                pixels[x, y] = (yellow_r, yellow_g, yellow_b, alpha)

    # Save processed image
    square.save(output_path, "PNG")
    print(f"Successfully processed and saved to {output_path}!")

if __name__ == "__main__":
    main()
