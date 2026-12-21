@markers
Feature: Markers
  A marker is found by its alternative text; the view shows the markers whose middle is inside the map.

  Background:
    Given I am on "/"
    And the map should be shown

  Scenario: Count the markers
    Then the map should have 6 markers
    And the map view should show 6 markers
    And the map should have the markers "London, Paris, Berlin, Madrid, Rome, Vienna"

  Scenario: The view shows one capital
    When I press "Show Paris"
    Then the map should be centred on 48.8566, 2.3522
    And the zoom level of the map should be 8
    And the map view should show the marker "Paris"
    And the map view should not show the marker "London"
    And the map view should show 1 marker
    And the map should have 6 markers

  Scenario: The tooltip of a marker
    When I point at the marker "Rome"
    Then the map should show the tooltip "Rome, a capital"
    And the map should not show the tooltip "Paris, a capital"
