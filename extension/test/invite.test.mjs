import assert from "node:assert/strict";
import { ethers } from "ethers";
import { newInvite, inviteCode, inviteLink, readInvite, replyText, replyCode, checkReply, inviteLive } from "../src/invite.js";
const T = 1_800_000_000, own = ethers.Wallet.createRandom(), friend = ethers.Wallet.createRandom(), thief = ethers.Wallet.createRandom();
const rec = (t, s) => ethers.verifyMessage(t, s), reply = async (i, w, as = w) => readInvite(inviteLink(replyCode(i, w.address, await as.signMessage(replyText(i, w.address)))));
const inv = newInvite(own.address, "eth", T), got = readInvite(`Hi! Help me watch my Safe: ${inviteLink(inviteCode(inv))} thanks`);
assert.deepEqual(got, { kind: "invite", k: "eth", o: own.address.toLowerCase(), c: inv.c, at: T });
assert.notEqual(newInvite(own.address, "eth", T).c, inv.c);
assert.ok(new URL(inviteLink(inviteCode(inv))).search === "?act=invite"); // nothing personal in the part a website receives
const r = await reply(got, friend);
assert.equal(checkReply(r, [inv], own.address, T + 60, rec).ok, friend.address.toLowerCase());
// refused: no such invite here, another account, too old, yourself, signed by someone else, another address slipped in
assert.equal(checkReply(r, [], own.address, T, rec).err, "none");
assert.equal(checkReply(r, [inv], thief.address, T, rec).err, "none");
assert.equal(checkReply(r, [inv], own.address, T + 8 * 86400, rec).err, "old");
assert.equal(checkReply(await reply(got, own), [inv], own.address, T, rec).err, "self");
assert.equal(checkReply(await reply(got, friend, thief), [inv], own.address, T, rec).err, "sig");
assert.equal(checkReply({ ...r, w: thief.address.toLowerCase() }, [inv], own.address, T, rec).err, "sig");
assert.equal(checkReply({ ...r, k: "base" }, [inv], own.address, T, rec).err, "none");
assert.equal(checkReply({ ...r, s: "0x" + "00".repeat(65) }, [inv], own.address, T, rec).err, "sig");
// made with an old invite's number but another network or owner: the signature is over this device's own facts
const other = { ...got, k: "base" }, rr = await reply(other, friend); assert.equal(checkReply({ ...rr, k: "eth" }, [inv], own.address, T, rec).err, "sig");
assert.ok(inviteLive(inv, T + 6 * 86400) && !inviteLive(inv, T + 7 * 86400) && !inviteLive({ at: T + 3 * 86400 }, T));
for (const bad of ["", "hello", "w1.", "w1." + "A".repeat(60), "r1.zzzz", own.address, own.privateKey, inviteCode(inv).slice(0, 50), "x".repeat(5000), "w1." + btoa('["eth","<img>","a",1]').padEnd(60, "A"), null]) assert.equal(readInvite(bad), null, String(bad).slice(0, 30));
console.log("invite: ok");
