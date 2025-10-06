# Flappy Bird Clone

This project is a minimal clone of the popular Flappy Bird game, implemented using HTML5 Canvas and vanilla JavaScript. The game features a simple interface and basic mechanics, allowing players to start the game by pressing the space bar.

## Project Structure

```
flappy-bird-clone
├── src
│   ├── index.html
│   ├── game.js
│   └── style.css
└── README.md
```

## Files Description

- **src/index.html**: Sets up the HTML structure for the game. It includes a canvas element with specified dimensions and links to the CSS and JavaScript files.
  
- **src/style.css**: Contains styles to center the canvas on the page and set a simple background for the game.
  
- **src/game.js**: Contains the main game logic. It initializes the canvas and context, defines a fixed timestep game loop with `update(dt)` and `draw()` functions, and implements a `resize()` function to maintain a 3:4 aspect ratio while scaling with the window. The `draw()` function paints a background gradient and displays the text "Press Space to Start".

## How to Run the Game

1. Clone the repository or download the project files.
2. Open `src/index.html` in a web browser.
3. Press the space bar to start the game.

## Additional Notes

- The game is designed to be responsive and will maintain a 3:4 aspect ratio when the window is resized.
- The game logic is minimal and can be expanded with additional features such as scoring, obstacles, and player controls.