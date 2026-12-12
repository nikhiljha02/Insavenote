import React from "react";
import Icon from "./Icon.jsx";
import { useAuth } from "../src/context/AuthContext.jsx";

function UserPopUp() {
  const { user, userLogged, logout } = useAuth();
  console.log("userLogged", userLogged);
  const handleLogout = () => {
    alert("You are not logged in");
  };
  if (!userLogged) {
    return (
      <div className="authBtn">
        <button
          className="login-btn"
          id="login"
          type="button"
          //   onClick={onClick}
        >
          Login
        </button>
      </div>
    );
  }
  return (
    <div className="menu">
      <div className="who">
        <b>{userLogged ? user.name : "jone doe"}</b>
        <span>{userLogged ? user.email : "jone@doe.com"}</span>
      </div>

      <button className="logout" onClick={userLogged ? logout : null}>
        <Icon n="logout" />
        Logout
      </button>
    </div>
  );
}

export default UserPopUp;
