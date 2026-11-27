package com.supportportal.auth.service;

import java.util.Map;
import java.util.List;
import com.supportportal.auth.model.User;

public interface UserService {
    /**
     * Authenticate user using email and password.
     * Returns a map containing token and user details on success.
     * Throws RuntimeException on failure.
     */
    Map<String,Object> authenticate(String email, String password);

    Map<String,Object> register(String name, String email, String phone, String password, String role);
    List<User> pendingOwners();
    User approveOwner(Long id);
}
