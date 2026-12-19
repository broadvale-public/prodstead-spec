# Lamp

GET / returns `lamp: on` or `lamp: off`. The lamp starts on.
POST /lamp with the body `off` or `on` sets the lamp. The next GET / shows that state.
