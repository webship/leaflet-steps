@layers
Feature: The layers control
  Base layers are the backgrounds, one at a time; the other layers are turned on and off.

  Background:
    Given I am on "/"
    And the map should be shown

  Scenario: What the layers control offers
    Then the map should offer the base layers "Light, Dark"
    And the map should offer the layers "Capitals, Mountain ranges, Rivers"
    And the "Light" base layer should be chosen
    And the "Dark" base layer should not be chosen
    And the "Capitals" layer should be on
    And the "Mountain ranges" layer should be off

  Scenario: Switch the background
    When I choose the "Dark" base layer
    Then the "Dark" base layer should be chosen
    And the "Light" base layer should not be chosen
    And the map should be shown

  Scenario: Turn layers on and off
    When I turn off the "Capitals" layer
    Then the "Capitals" layer should be off
    And the map should have no markers
    When I turn on the "Mountain ranges" layer
    Then the "Mountain ranges" layer should be on
    And the map should have 5 shapes
    When I turn on the "Capitals" layer
    Then the map should have 6 markers
