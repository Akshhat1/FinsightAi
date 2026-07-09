package com.finsightai;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.boot.autoconfigure.domain.EntityScan;

@SpringBootApplication
@EnableJpaRepositories("com.finsightai.repository")
@EntityScan("com.finsightai.model")
public class FinsightAiApplication {

    public static void main(String[] args) {
        SpringApplication.run(FinsightAiApplication.class, args);
    }
}
