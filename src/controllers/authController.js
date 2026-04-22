const Joi = require("joi");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const config = require("../config");

const schema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).max(128).required(),
});

async function register(req, res, next) {
  try {
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.message });
    const exists = await User.exists({ email: value.email });
    if (exists) return res.status(409).json({ error: "Email already registered" });
    const passwordHash = await bcrypt.hash(value.password, 10);
    const user = await User.create({ email: value.email, passwordHash });
    const token = jwt.sign({ sub: user._id.toString(), email: user.email }, config.jwtSecret, { expiresIn: "7d" });
    res.status(201).json({ token });
  } catch (err) { next(err); }
}

async function login(req, res, next) {
  try {
    const { error, value } = schema.validate(req.body);
    if (error) return res.status(400).json({ error: error.message });
    const user = await User.findOne({ email: value.email });
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    const ok = await bcrypt.compare(value.password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });
    const token = jwt.sign({ sub: user._id.toString(), email: user.email }, config.jwtSecret, { expiresIn: "7d" });
    res.json({ token });
  } catch (err) { next(err); }
}

module.exports = { register, login };
