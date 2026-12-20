import base from "./base";
import train from "./train";
import cardio from "./cardio";
import app from "./app";
import report from "./report";
import mobile from "./mobile";
const dict = { ...base, ...train, ...cardio, ...app, ...report, ...mobile };
export default dict;
