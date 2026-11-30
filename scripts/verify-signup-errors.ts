import assert from "node:assert/strict";
import { mapSignupAuthError } from "../src/lib/auth/signup-errors";

const exists = mapSignupAuthError({ message: "User already registered", code: "user_already_exists" });
assert.equal(exists.alreadyExists, true);
assert.equal(exists.message, "Un compte existe déjà avec cet email.");
assert.equal(exists.message.includes("User already"), false);
const arabic = mapSignupAuthError({ message: "User already registered" }, "ar");
assert.equal(arabic.alreadyExists, true);
assert.equal(arabic.message, "يوجد حساب بهذا البريد مسبقا.");
const generic = mapSignupAuthError({ message: "Database error saving new user" });
assert.equal(generic.alreadyExists, false);
assert.equal(generic.message.includes("Database"), false);
console.log("Inscription : erreurs Supabase traduites en français et en arabe.");
